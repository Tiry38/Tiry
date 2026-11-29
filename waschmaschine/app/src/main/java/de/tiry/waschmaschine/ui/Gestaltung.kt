package de.tiry.waschmaschine.ui

import android.content.Context
import android.provider.Settings
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.ImageShader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import de.tiry.waschmaschine.R
import kotlin.random.Random

/**
 * Gestaltung „Bullauge bei Nacht“: ein Grundton (Nachtwasser, oklch ≈ 0.15 0.015 245)
 * und EIN radikaler Akzent (Laugen-Gelbgrün, oklch ≈ 0.94 0.21 125). Farbe ist Ereignis, nicht Tapete.
 */
object Farbe {
    val Grund = Color(0xFF0A0F14)
    val Tiefe = Color(0xFF060A0E)
    val Linie = Color(0xFF1E2A35)
    val Flaeche = Color(0xFF121A22)     // ruhige Fläche für Gruppen
    val Flaeche2 = Color(0xFF18222C)
    val Tinte = Color(0xFFEAF0F3)      // 16.9:1 auf Grund
    val Nebel = Color(0xFF8D9BA8)      // 6.9:1 auf Grund
    val Akzent = Color(0xFFD4FF3A)     // 16.2:1 auf Grund
    val AufAkzent = Color(0xFF0A0F14)
}

/** Eine Schrift (Geist), klare Größenstufen, normale Schreibweise – keine Deko-Beschriftungen. */
@OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)
object Schrift {
    private fun g(w: Int) = Font(R.font.geist, FontWeight(w), variationSettings = FontVariation.Settings(FontVariation.weight(w)))
    val Geist = FontFamily(g(400), g(500), g(600), g(700))

    /** Restzeit – das Wichtigste auf dem Bildschirm. */
    val Zahl = TextStyle(fontFamily = Geist, fontWeight = FontWeight(700), fontSize = 96.sp, lineHeight = 96.sp, letterSpacing = (-4).sp, color = Farbe.Tinte)
    val Titel = TextStyle(fontFamily = Geist, fontWeight = FontWeight(650), fontSize = 28.sp, lineHeight = 34.sp, letterSpacing = (-0.6).sp, color = Farbe.Tinte)
    val Wert = TextStyle(fontFamily = Geist, fontWeight = FontWeight(600), fontSize = 20.sp, lineHeight = 26.sp, letterSpacing = (-0.2).sp, color = Farbe.Tinte)
    val Text = TextStyle(fontFamily = Geist, fontWeight = FontWeight(400), fontSize = 16.sp, lineHeight = 24.sp, color = Farbe.Tinte)
    val Klein = TextStyle(fontFamily = Geist, fontWeight = FontWeight(500), fontSize = 14.sp, lineHeight = 20.sp, color = Farbe.Nebel)

    // Alte Namen → neue Stile (damit bestehende Stellen sofort im neuen Look erscheinen)
    val Riesig = Zahl
    val Gross = Titel
    val Mittel = Wert
    val Etikett = Klein
}

/** Reduzierte Bewegung: Animationen in den Android-Einstellungen aus? */
fun Context.wenigBewegung(): Boolean =
    Settings.Global.getFloat(contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

@Composable
fun wenigBewegung(): Boolean { val c = LocalContext.current; return remember { c.wenigBewegung() } }

/** Feines Korn über allem – Material statt glatter Fläche. */
private val korn: ImageBitmap by lazy {
    val n = 128; val r = Random(7)
    val px = IntArray(n * n) { val v = r.nextInt(256); (r.nextInt(18) shl 24) or (v shl 16) or (v shl 8) or v }
    android.graphics.Bitmap.createBitmap(px, n, n, android.graphics.Bitmap.Config.ARGB_8888).asImageBitmap()
}

fun Modifier.korn(): Modifier = drawWithCache {
    val b = ShaderBrush(ImageShader(korn, TileMode.Repeated, TileMode.Repeated))
    onDrawWithContent { drawContent(); drawRect(b) }
}

@Composable
fun Flaeche(modifier: Modifier = Modifier, inhalt: @Composable () -> Unit) {
    Box(modifier.fillMaxSize().korn()) { inhalt() }
}
