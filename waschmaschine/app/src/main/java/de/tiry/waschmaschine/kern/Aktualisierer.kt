package de.tiry.waschmaschine.kern

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import de.tiry.waschmaschine.BuildConfig
import de.tiry.waschmaschine.R
import de.tiry.waschmaschine.logik.Status
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * Hält die App selbst aktuell: schaut regelmäßig auf GitHub, lädt eine neuere Version und installiert sie
 * ohne Nachfrage (Android 12+: App aktualisiert sich selbst). Nie während eines Waschgangs.
 */
object Aktualisierer {
    const val BASIS = "https://github.com/Tiry38/downloads/releases/download/waschmaschine-latest/"

    fun planen(ctx: Context) {
        val netz = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        val wm = WorkManager.getInstance(ctx)
        wm.enqueueUniquePeriodicWork("aktualisieren-regelmaessig", ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<UpdateArbeiter>(6, TimeUnit.HOURS).setConstraints(netz).build())
        wm.enqueueUniqueWork("aktualisieren-jetzt", ExistingWorkPolicy.KEEP,
            OneTimeWorkRequestBuilder<UpdateArbeiter>().setConstraints(netz).build())
    }

    fun darfInstallieren(ctx: Context) = ctx.packageManager.canRequestPackageInstalls()

    suspend fun neuesteVersion(): Int? = withContext(Dispatchers.IO) {
        runCatching {
            val text = holen(BASIS + "version.json").decodeToString()
            Json.parseToJsonElement(text).jsonObject["versionCode"]!!.jsonPrimitive.int
        }.getOrNull()
    }

    /** true = Installation angestoßen. */
    suspend fun aktualisiere(ctx: Context): Boolean = withContext(Dispatchers.IO) {
        val neu = neuesteVersion() ?: return@withContext false
        if (neu <= BuildConfig.VERSION_CODE) return@withContext false
        val buch = Zentrale.von(ctx).ablage.laufbuch
        if (buch.letzterStatus == Status.LAEUFT || buch.letzterStatus == Status.PAUSE) return@withContext false // nie mitten im Waschgang
        if (!darfInstallieren(ctx)) { hinweisErlaubnis(ctx); return@withContext false }
        val apk = File(ctx.cacheDir, "update.apk")
        apk.writeBytes(holen(BASIS + "Waschmaschine.apk"))
        val pi = ctx.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(ctx.packageName)
            if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
            if (Build.VERSION.SDK_INT >= 34) setPackageSource(PackageInstaller.PACKAGE_SOURCE_DOWNLOADED_FILE)
        }
        val id = pi.createSession(params)
        pi.openSession(id).use { s ->
            s.openWrite("app.apk", 0, apk.length()).use { out -> apk.inputStream().use { it.copyTo(out) }; s.fsync(out) }
            val rueck = PendingIntent.getBroadcast(ctx, id, Intent(ctx, UpdateEmpfaenger::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE)
            s.commit(rueck.intentSender)
        }
        true
    }

    private fun holen(adresse: String): ByteArray {
        var url = adresse
        repeat(5) {
            val c = URL(url).openConnection() as HttpURLConnection
            c.instanceFollowRedirects = false; c.connectTimeout = 15000; c.readTimeout = 60000
            when (c.responseCode) {
                in 300..399 -> { url = c.getHeaderField("Location"); c.disconnect() }
                200 -> return c.inputStream.use { it.readBytes() }
                else -> error("HTTP ${c.responseCode}")
            }
        }
        error("Zu viele Weiterleitungen")
    }

    private fun hinweisErlaubnis(ctx: Context) {
        val i = Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, android.net.Uri.parse("package:" + ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        melde(ctx, "Neue Version bereit", "Einmal „Unbekannte Apps installieren“ erlauben – danach aktualisiert sich die App selbst.", i)
    }

    fun melde(ctx: Context, titel: String, text: String, ziel: Intent) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("update", "App-Updates", NotificationManager.IMPORTANCE_DEFAULT))
        if (!Zentrale.von(ctx).melder.darf()) return
        nm.notify(77, NotificationCompat.Builder(ctx, "update").setSmallIcon(R.drawable.ic_trommel).setContentTitle(titel).setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text)).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(ctx, 77, ziel, PendingIntent.FLAG_IMMUTABLE)).build())
    }
}

class UpdateArbeiter(ctx: Context, p: WorkerParameters) : CoroutineWorker(ctx, p) {
    override suspend fun doWork(): Result { runCatching { Aktualisierer.aktualisiere(applicationContext) }; return Result.success() }
}

/** Rückmeldung des Installers. Verlangt Android doch eine Bestätigung (z. B. allererstes Update), kommt ein Tipp-Hinweis. */
class UpdateEmpfaenger : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, -999) == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            @Suppress("DEPRECATION")
            val bestaetigen = (if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java) else intent.getParcelableExtra(Intent.EXTRA_INTENT)) ?: return
            bestaetigen.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            // Im Vordergrund direkt zeigen, sonst als Benachrichtigung
            runCatching { ctx.startActivity(bestaetigen) }.onFailure {
                Aktualisierer.melde(ctx, "Update bereit", "Einmal antippen zum Bestätigen – danach laufen Updates von selbst.", bestaetigen)
            }
        }
    }
}
