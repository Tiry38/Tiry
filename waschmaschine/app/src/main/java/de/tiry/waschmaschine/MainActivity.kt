package de.tiry.waschmaschine

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import de.tiry.waschmaschine.cloud.SchluesselAbruf
import de.tiry.waschmaschine.kern.Planer
import de.tiry.waschmaschine.kern.Zentrale
import de.tiry.waschmaschine.logik.WireGuardImport
import de.tiry.waschmaschine.speicher.Favorit
import de.tiry.waschmaschine.speicher.TunnelDaten
import de.tiry.waschmaschine.ui.Anmeldung
import de.tiry.waschmaschine.ui.Auftrag
import de.tiry.waschmaschine.ui.EinrichtungsStand
import de.tiry.waschmaschine.ui.Einstellungen
import de.tiry.waschmaschine.ui.Farbe
import de.tiry.waschmaschine.ui.Schrift
import de.tiry.waschmaschine.ui.StartAktionen
import de.tiry.waschmaschine.ui.Startseite
import de.tiry.waschmaschine.ui.Steuern
import de.tiry.waschmaschine.ui.Verlauf
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

enum class Seite { START, STEUERN, VERLAUF, EINSTELLUNGEN, ANMELDUNG }

/** Offizielle Home-Connect-App (nur zum einmaligen Koppeln nötig). */
const val HOME_CONNECT_PAKET = "com.bshg.homeconnect.android.release"

class MainActivity : ComponentActivity() {
    private val z by lazy { Zentrale.von(this) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { Wurzel() }
    }

    override fun onStart() { super.onStart(); z.start("oberflaeche") }
    override fun onStop() { super.onStop(); z.stop("oberflaeche") }

    /** Findet die Home-Connect-App über ihren angezeigten Namen (nicht über eine geratene Paket-ID). */
    private fun homeConnectApp(): String? = runCatching {
        val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        packageManager.queryIntentActivities(i, 0).firstOrNull { r ->
            val name = r.loadLabel(packageManager).toString()
            name.contains("Home Connect", true) && r.activityInfo.packageName != packageName
        }?.activityInfo?.packageName
    }.getOrNull()

    @SuppressLint("BatteryLife")
    private fun akkuAusnahme() {
        val pm = getSystemService(PowerManager::class.java)
        if (!pm.isIgnoringBatteryOptimizations(packageName))
            runCatching { startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) }
    }

    @Composable
    private fun Wurzel() {
        val ctx = LocalContext.current
        val scope = rememberCoroutineScope()
        var profil by remember { mutableStateOf(z.ablage.profil) }
        var tunnelDa by remember { mutableStateOf(z.ablage.tunnel != null) }
        var unterwegsFertig by remember { mutableStateOf(z.ablage.tunnel != null || z.ablage.unterwegsUebersprungen) }
        var seite by remember { mutableStateOf(Seite.START) }
        var stand by remember { mutableStateOf(EinrichtungsStand(schritt = if (profil == null) 1 else 2)) }
        var abruf by remember { mutableStateOf<SchluesselAbruf?>(null) }
        var popups by remember { mutableStateOf(z.ablage.popups) }
        var favoriten by remember { mutableStateOf(z.ablage.favoriten) }
        var fernstartFrage by remember { mutableStateOf<Auftrag?>(null) }
        var wartenderTunnel by remember { mutableStateOf<TunnelDaten?>(null) }
        val zustand by z.zustand.collectAsState()
        val weg by z.weg.collectAsState()
        val verbindet by z.verbindet.collectAsState()

        var absturz by remember { mutableStateOf(java.io.File(filesDir, "absturz.txt").takeIf { it.exists() }?.readText()) }
        absturz?.let { bericht ->
            de.tiry.waschmaschine.ui.Absturzbericht(bericht,
                kopieren = { getSystemService(android.content.ClipboardManager::class.java).setPrimaryClip(android.content.ClipData.newPlainText("Absturz", bericht)); Toast.makeText(ctx, "Kopiert – einfach an Claude schicken.", Toast.LENGTH_LONG).show() },
                weiter = { java.io.File(filesDir, "absturz.txt").delete(); absturz = null })
            return
        }

        val benachrichtigung = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { akkuAusnahme() }

        fun tunnelSpeichern(t: TunnelDaten) {
            z.ablage.tunnel = t; tunnelDa = true; unterwegsFertig = true
            stand = stand.copy(laeuft = false, meldung = "Unterwegs eingerichtet: ${t.endpunkt}. Heimnetz ${t.heimnetze.joinToString()}.", fehler = null)
            z.neuVerbinden(); seite = Seite.START
        }
        val vpnZustimmung = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
            val t = wartenderTunnel
            if (z.tunnel.zustimmungNoetig() == null && t != null) tunnelSpeichern(t)
            else stand = stand.copy(laeuft = false, fehler = "Ohne die VPN-Erlaubnis geht es unterwegs nicht. Bitte noch einmal und „OK“ tippen.")
        }
        fun importiere(text: String?) {
            if (text.isNullOrBlank()) { stand = stand.copy(laeuft = false); return }
            try {
                val e = WireGuardImport.alsSplitTunnel(text, packageName)
                val t = TunnelDaten(e.konfig, e.heimnetze, e.endpunkt)
                val i = z.tunnel.zustimmungNoetig()
                if (i == null) tunnelSpeichern(t) else { wartenderTunnel = t; vpnZustimmung.launch(i) }
            } catch (f: WireGuardImport.Fehler) { stand = stand.copy(laeuft = false, fehler = f.message) }
        }
        val datei = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u ->
            importiere(u?.let { runCatching { contentResolver.openInputStream(it)?.use { s -> s.readBytes().decodeToString() } }.getOrNull() })
        }
        val zxing = rememberLauncherForActivityResult(ScanContract()) { r -> importiere(r.contents) }
        fun scanne() {
            stand = stand.copy(fehler = null)
            // Erst der starke Google-Scanner; gibt es den auf dem Handy nicht, der eingebaute
            de.tiry.waschmaschine.netz.QrLeser.scanne(ctx, ok = { importiere(it) }, fehler = { e ->
                if (e != null) zxing.launch(ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setPrompt("QR-Code aus der FRITZ!Box").setBeepEnabled(false).setOrientationLocked(false))
            })
        }
        val bild = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { u ->
            if (u == null) return@rememberLauncherForActivityResult
            stand = stand.copy(laeuft = true, fehler = null, meldung = "Lese den QR-Code aus dem Bild …")
            de.tiry.waschmaschine.netz.QrLeser.ausBild(ctx, u, ok = { importiere(it) }, fehler = { e -> stand = stand.copy(laeuft = false, meldung = null, fehler = e.message ?: "Kein QR-Code im Bild gefunden.") })
        }

        BackHandler(seite != Seite.START) { seite = Seite.START }

        val einrichten = profil == null || !unterwegsFertig
        if (seite == Seite.ANMELDUNG && abruf != null) {
            Anmeldung(abruf!!.anmeldeAdresse, abbrechen = { seite = Seite.START; stand = stand.copy(laeuft = false) }) { url ->
                seite = Seite.START
                stand = stand.copy(laeuft = true, meldung = "Hole den Schlüssel …", fehler = null)
                scope.launch {
                    try {
                        val funde = withContext(Dispatchers.IO) { abruf!!.hole(abruf!!.codeAus(url)) }
                        val f = funde.firstOrNull { it.istWaschmaschine } ?: funde.firstOrNull()
                            ?: throw IllegalStateException("In deinem Konto ist keine Waschmaschine gekoppelt – die alte Kopplung ist weg. Tippe oben auf „C“ und koppel sie einmal neu, dann hier nochmal.")
                        stand = stand.copy(meldung = "Schlüssel da. Suche die Maschine im WLAN …")
                        val adr = withTimeoutOrNull(60_000) { z.suche.finde(f.profil) { m -> stand = stand.copy(meldung = m) } }
                        z.ablage.profil = f.profil.copy(adresse = adr)
                        profil = z.ablage.profil
                        Planer.regelmaessig(ctx)
                        stand = EinrichtungsStand(schritt = 2, meldung = if (adr != null) "Verbunden: ${f.profil.marke} ${f.profil.vib.ifEmpty { f.profil.typ }} unter $adr." else "Schlüssel gespeichert. Die Maschine ist gerade nicht im WLAN zu sehen – die App sucht sie automatisch weiter.")
                        if (Build.VERSION.SDK_INT >= 33) benachrichtigung.launch(Manifest.permission.POST_NOTIFICATIONS) else akkuAusnahme()
                        z.neuVerbinden()
                    } catch (t: Throwable) {
                        stand = stand.copy(laeuft = false, meldung = null, fehler = t.message ?: "Das hat nicht geklappt. Bitte noch einmal.")
                    }
                }
            }
            return
        }
        // Live-Prüfung für den Assistenten: Ist schon ein Home-Connect-Gerät im WLAN?
        var imWlan by remember { mutableStateOf<String?>(null) }
        var suchtWlan by remember { mutableStateOf(false) }
        LaunchedEffect(profil == null) {
            while (profil == null && imWlan == null) {
                suchtWlan = true; imWlan = z.suche.homeConnectImWlan(7000); suchtWlan = false
                if (imWlan == null) delay(4000)
            }
        }
        fun oeffne(url: String) = runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            .onFailure { Toast.makeText(ctx, "Kein Browser gefunden: $url", Toast.LENGTH_LONG).show() }

        if (profil == null && seite != Seite.EINSTELLUNGEN) {
            de.tiry.waschmaschine.ui.Assistent(stand, imWlanGefunden = imWlan, sucht = suchtWlan, aktionen = de.tiry.waschmaschine.ui.AssistentAktionen(
                fritzBoxOeffnen = { oeffne("http://fritz.box") },
                homeConnectApp = {
                    val start = packageManager.getLaunchIntentForPackage(HOME_CONNECT_PAKET)
                    if (start != null) startActivity(start) else oeffne("https://play.google.com/store/search?q=Home%20Connect%20BSH&c=apps")
                },
                schluesselHolen = { abruf = SchluesselAbruf(); seite = Seite.ANMELDUNG },
                anleitungPdf = { oeffne("https://www.siemens-home.bsh-group.com/de/de/product/WM14UR5EM2") },
            ))
            return
        }
        if (einrichten && seite != Seite.EINSTELLUNGEN) {
            de.tiry.waschmaschine.ui.UnterwegsAssistent(stand, aktionen = de.tiry.waschmaschine.ui.UnterwegsAktionen(
                fritzBoxOeffnen = { oeffne("http://fritz.box") },
                qrScannen = { scanne() },
                dateiWaehlen = { datei.launch(arrayOf("*/*")) },
                spaeter = { z.ablage.unterwegsUebersprungen = true; unterwegsFertig = true },
                ausBild = { bild.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            ))
            return
        }

        fun ausfuehren(a: Auftrag) {
            val gesendet = System.currentTimeMillis()
            if (!z.befehl { it.starte(a.programm, a.optionen) }) { Toast.makeText(ctx, "Keine Verbindung zur Maschine.", Toast.LENGTH_LONG).show(); return }
            Toast.makeText(ctx, "Startbefehl gesendet: ${a.name}", Toast.LENGTH_SHORT).show(); seite = Seite.START
            // Ehrliche Rückmeldung: hat die Maschine angenommen oder abgelehnt?
            scope.launch {
                repeat(16) {
                    delay(500)
                    val ab = z.maschine?.letzteAblehnung
                    if (ab != null && ab.third >= gesendet && ab.first.startsWith("/ro/")) {
                        Toast.makeText(ctx, "Die Maschine hat den Start abgelehnt (Code ${ab.second}). Fernstart an der Maschine aktiv (Handy-Taste kurz, Symbol leuchtet)? Tür zu?", Toast.LENGTH_LONG).show(); return@launch
                    }
                    if (z.zustand.value?.laeuftGerade == true) { Toast.makeText(ctx, "Läuft: ${a.name}", Toast.LENGTH_SHORT).show(); return@launch }
                }
                Toast.makeText(ctx, "Keine Bestätigung der Maschine. Bitte an der Maschine nachsehen.", Toast.LENGTH_LONG).show()
            }
        }
        fun starte(a: Auftrag) { if (!z.ablage.fernstartBestaetigt) fernstartFrage = a else ausfuehren(a) }

        var updateFrage by remember { mutableStateOf(!de.tiry.waschmaschine.kern.Aktualisierer.darfInstallieren(ctx) && !z.ablage.updateGefragt) }
        if (updateFrage && fernstartFrage == null) {
            AlertDialog(
                onDismissRequest = { updateFrage = false; z.ablage.updateGefragt = true },
                containerColor = Farbe.Grund,
                title = { Text("Automatische Updates", style = Schrift.Gross) },
                text = { Text("Damit sich die App künftig selbst aktualisiert: im nächsten Fenster den Schalter „Aus dieser Quelle erlauben“ einschalten und zurück. Nur ein Mal.", style = Schrift.Text) },
                confirmButton = { de.tiry.waschmaschine.ui.Textaktion("ERLAUBEN", farbe = Farbe.Akzent) {
                    updateFrage = false; z.ablage.updateGefragt = true
                    runCatching { startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName"))) }
                } },
                dismissButton = { de.tiry.waschmaschine.ui.Textaktion("SPÄTER", farbe = Farbe.Nebel) { updateFrage = false; z.ablage.updateGefragt = true } },
            )
        }

        fernstartFrage?.let { a ->
            AlertDialog(
                onDismissRequest = { fernstartFrage = null },
                containerColor = Farbe.Grund,
                title = { Text("Erster Fernstart", style = Schrift.Gross) },
                text = { Text("Die Maschine startet jetzt „${a.name}“ – ohne dass jemand davorsteht. Wäsche drin, Tür zu, Wasserhahn auf?", style = Schrift.Text) },
                confirmButton = { de.tiry.waschmaschine.ui.Textaktion("JA, STARTEN", farbe = Farbe.Akzent) { z.ablage.fernstartBestaetigt = true; fernstartFrage = null; ausfuehren(a) } },
                dismissButton = { de.tiry.waschmaschine.ui.Textaktion("NEIN", farbe = Farbe.Nebel) { fernstartFrage = null } },
            )
        }

        AnimatedContent(seite, transitionSpec = { (slideInHorizontally(spring(0.8f, 380f)) { it / 5 } + fadeIn()) togetherWith fadeOut() }, label = "seite") { s ->
            when (s) {
                Seite.STEUERN -> profil?.let { p -> Steuern(p, zustand?.fernstartErlaubt == true, { seite = Seite.START }, ::starte, verfuegbar = { u -> z.maschine?.verfuegbar(u) ?: true }, merken = { a ->
                    favoriten = (listOf(Favorit(a.name, a.programm, a.optionen)) + favoriten.filter { it.name != a.name }).take(6)
                    z.ablage.favoriten = favoriten; Toast.makeText(ctx, "Als Favorit gemerkt.", Toast.LENGTH_SHORT).show()
                }) }
                Seite.VERLAUF -> Verlauf(z.ablage.verlauf) { seite = Seite.START }
                Seite.EINSTELLUNGEN -> Einstellungen(popups, { popups = it; z.ablage.popups = it }, { seite = Seite.START }, tunnelDa,
                    unterwegsEinrichten = { stand = EinrichtungsStand(schritt = 2); unterwegsFertig = false; seite = Seite.START },
                    geraetNeu = { z.ablage.profil = null; profil = null; z.abgemeldetLeeren(); stand = EinrichtungsStand(schritt = 1); seite = Seite.START },
                    adresse = profil?.adresse,
                    version = BuildConfig.VERSION_NAME,
                    homeConnect = homeConnectApp().let { pkg -> de.tiry.waschmaschine.ui.FremdApp(pkg != null,
                        popupsAus = { pkg?.let { runCatching { startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, it)) } } },
                        entfernen = { pkg?.let { p -> runCatching { startActivity(Intent(Intent.ACTION_DELETE, Uri.parse("package:$p"))) }
                            .onFailure { runCatching { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$p"))) } } } },
                    ) },
                    updateSuchen = {
                        Toast.makeText(ctx, "Suche nach Update …", Toast.LENGTH_SHORT).show()
                        scope.launch {
                            val neu = de.tiry.waschmaschine.kern.Aktualisierer.neuesteVersion()
                            when {
                                neu == null -> Toast.makeText(ctx, "GitHub nicht erreichbar. Später nochmal.", Toast.LENGTH_LONG).show()
                                neu <= BuildConfig.VERSION_CODE -> Toast.makeText(ctx, "Du hast die neueste Version (${BuildConfig.VERSION_NAME}).", Toast.LENGTH_LONG).show()
                                !de.tiry.waschmaschine.kern.Aktualisierer.darfInstallieren(ctx) -> runCatching { startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName"))) }
                                    .also { Toast.makeText(ctx, "Einmal „Aus dieser Quelle erlauben“ einschalten, zurück und nochmal tippen.", Toast.LENGTH_LONG).show() }
                                else -> { Toast.makeText(ctx, "Lade Version 1.0.$neu – die App startet danach neu.", Toast.LENGTH_LONG).show(); de.tiry.waschmaschine.kern.Aktualisierer.aktualisiere(ctx) }
                            }
                        }
                    },
                    diagnose = { profil?.let { p ->
                        val text = diagnoseText(p, z)
                        startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Gerätedaten senden"))
                    } })
                else -> {
                    var jetzt by remember { mutableStateOf(System.currentTimeMillis()) }
                    LaunchedEffect(Unit) { while (true) { delay(20_000); jetzt = System.currentTimeMillis() } }
                    Startseite(zustand, weg, verbindet, profil?.vib?.ifEmpty { null } ?: profil?.typ ?: "", favoriten, jetzt, StartAktionen(
                        pause = { z.befehl { it.pause() } }, fortsetzen = { z.befehl { it.fortsetzen() } },
                        abbrechen = { z.befehl { it.abbrechen() } }, steuern = { seite = Seite.STEUERN },
                        favorit = { f -> starte(Auftrag(f.name, f.programmUid, f.optionen)) },
                        verlauf = { seite = Seite.VERLAUF }, einstellungen = { seite = Seite.EINSTELLUNGEN },
                    ))
                }
            }
        }
    }
}


/** Gerätedaten für die Fehlersuche – OHNE Schlüssel, ohne Passwörter, ohne Tunnel-Daten. */
fun diagnoseText(p: de.tiry.waschmaschine.protokoll.GeraeteProfil, z: Zentrale): String = buildString {
    val m = z.maschine
    appendLine("Waschmaschine-App Diagnose")
    appendLine("Modell: ${p.marke} ${p.vib} (${p.typ}), Protokoll: ${if (p.nutztTls) "TLS-PSK 443" else "AES 80"}, Merkmale: ${p.merkmale.size}")
    appendLine("Zustand: ${z.zustand.value}")
    appendLine("Letzte Ablehnung: ${m?.letzteAblehnung}")
    appendLine("-- Programme laut Beschreibung (${p.programme.size}):")
    p.programme.forEach { appendLine("${it.uid} ${p.merkmale[it.uid]?.name} opt=${it.optionen}") }
    appendLine("-- Alle Programm-Namen der Maschine:")
    p.merkmale.filter { it.value.name.contains(".Program.") }.forEach { (u, mk) -> appendLine("$u ${mk.name} live-verfuegbar=${m?.verfuegbar(u)}") }
    appendLine("-- Optionen:")
    p.merkmale.filter { it.value.name.contains(".Option.") }.forEach { (u, mk) -> appendLine("$u ${mk.name} zugriff=${mk.zugriff} min=${mk.min} max=${mk.max} werte=${mk.werte?.values?.map { it.substringAfterLast('.') }} live=${m?.grenzen(u)}") }
}
