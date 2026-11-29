package de.tiry.waschmaschine.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.cos
import kotlin.math.sin

val Rund = RoundedCornerShape(16.dp)
val RundKlein = RoundedCornerShape(12.dp)

/** Hauptknopf: volle Breite, 56 dp hoch, gefüllt im Akzent. dunkel = gleichwertige Alternative. */
@Composable
fun Haupttaste(text: String, modifier: Modifier = Modifier, aktiv: Boolean = true, dunkel: Boolean = false, onClick: () -> Unit) {
    val hg = when { !aktiv -> Farbe.Flaeche; dunkel -> Farbe.Flaeche2; else -> Farbe.Akzent }
    val fg = when { !aktiv -> Farbe.Nebel; dunkel -> Farbe.Tinte; else -> Farbe.AufAkzent }
    Box(
        modifier.fillMaxWidth().defaultMinSize(minHeight = 56.dp).clip(Rund).background(hg)
            .clickable(enabled = aktiv, role = Role.Button, onClick = onClick).padding(horizontal = 20.dp, vertical = 14.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, style = Schrift.Wert.copy(color = fg, fontSize = 17.sp, textAlign = TextAlign.Center)) }
}

/** Zweitknopf: umrandet. */
@Composable
fun Nebentaste(text: String, modifier: Modifier = Modifier, warnend: Boolean = false, onClick: () -> Unit) {
    Box(
        modifier.defaultMinSize(minHeight = 52.dp).clip(Rund).border(1.5.dp, if (warnend) Farbe.Akzent else Farbe.Linie, Rund)
            .clickable(role = Role.Button, onClick = onClick).padding(horizontal = 18.dp, vertical = 12.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, style = Schrift.Wert.copy(fontSize = 16.sp, color = if (warnend) Farbe.Akzent else Farbe.Tinte, textAlign = TextAlign.Center)) }
}

/** Textlink (für seltene Aktionen). */
@Composable
fun Textaktion(text: String, modifier: Modifier = Modifier, farbe: Color = Farbe.Tinte, onClick: () -> Unit) {
    Box(modifier.defaultMinSize(minHeight = 48.dp).clip(RundKlein).clickable(role = Role.Button, onClick = onClick).padding(horizontal = 4.dp), contentAlignment = Alignment.CenterStart) {
        Text(text, style = Schrift.Text.copy(color = farbe, fontWeight = androidx.compose.ui.text.font.FontWeight(600)))
    }
}

/** Abschnittsüberschrift in normaler Schreibweise. */
@Composable
fun Abschnitt(text: String, modifier: Modifier = Modifier) {
    Text(text, style = Schrift.Klein, modifier = modifier.padding(bottom = 8.dp))
}

/** Kompatibel zu alten Aufrufen: nummerierte Etiketten gibt es nicht mehr – nur noch der Text. */
@Composable
fun Etikett(@Suppress("UNUSED_PARAMETER") nummer: String, text: String, modifier: Modifier = Modifier, farbe: Color = Farbe.Nebel) {
    Text(text, style = Schrift.Klein.copy(color = farbe), modifier = modifier)
}

@Composable
fun Punkt(farbe: Color, modifier: Modifier = Modifier) { Box(modifier.size(8.dp).clip(CircleShape).background(farbe)) }

/** Ruhige Gruppe (eine Ebene, kein Kasten-im-Kasten). */
@Composable
fun Gruppe(modifier: Modifier = Modifier, inhalt: @Composable () -> Unit) {
    Column(modifier.fillMaxWidth().clip(Rund).background(Farbe.Flaeche).padding(horizontal = 18.dp, vertical = 16.dp)) { inhalt() }
}

/** Beschriftung oben klein, Wert darunter groß. */
@Composable
fun Angabe(beschriftung: String, wert: String, modifier: Modifier = Modifier, hervor: Boolean = false) {
    Column(modifier) {
        Text(beschriftung, style = Schrift.Klein)
        Text(wert, style = Schrift.Wert.copy(color = if (hervor) Farbe.Akzent else Farbe.Tinte), modifier = Modifier.padding(top = 2.dp))
    }
}

/** Segmentierte Auswahl in einer Fläche – horizontal scrollbar, wenn viele Werte. */
@Composable
fun Auswahlzeile(werte: List<Pair<String, Boolean>>, stil: TextStyle = Schrift.Text, onWahl: (Int) -> Unit) {
    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items(werte.size) { i ->
            val (t, an) = werte[i]
            Box(
                Modifier.defaultMinSize(minHeight = 48.dp).clip(RundKlein)
                    .background(if (an) Farbe.Akzent else Farbe.Flaeche)
                    .clickable(role = Role.RadioButton) { onWahl(i) }.padding(horizontal = 16.dp, vertical = 12.dp),
                contentAlignment = Alignment.Center,
            ) { Text(t, style = stil.copy(color = if (an) Farbe.AufAkzent else Farbe.Tinte, fontWeight = androidx.compose.ui.text.font.FontWeight(if (an) 600 else 500))) }
        }
    }
}

enum class Symbol { ZAHNRAD, REGLER, UHR, ZURUECK, WLAN, HAUS, WELT }

/** Schlichte, selbst gezeichnete Linien-Symbole (gleiche Strichstärke). */
@Composable
fun SymbolTaste(symbol: Symbol, beschreibung: String, modifier: Modifier = Modifier, groesse: Dp = 48.dp, onClick: () -> Unit) {
    Box(modifier.size(groesse).clip(CircleShape).clickable(role = Role.Button, onClick = onClick).semantics { contentDescription = beschreibung }, contentAlignment = Alignment.Center) {
        SymbolBild(symbol, Modifier.size(24.dp), Farbe.Tinte)
    }
}

@Composable
fun SymbolBild(symbol: Symbol, modifier: Modifier = Modifier, farbe: Color = Farbe.Tinte) {
    Canvas(modifier) {
        val w = size.width; val s = Stroke(w * 0.085f, cap = StrokeCap.Round)
        val m = Offset(w / 2, w / 2)
        when (symbol) {
            Symbol.ZAHNRAD -> {
                drawCircle(farbe, w * 0.16f, m, style = s)
                for (i in 0 until 8) {
                    val a = i * Math.PI / 4
                    drawLine(farbe, m + Offset(cos(a).toFloat(), sin(a).toFloat()) * (w * 0.30f), m + Offset(cos(a).toFloat(), sin(a).toFloat()) * (w * 0.42f), s.width, StrokeCap.Round)
                }
                drawCircle(farbe, w * 0.30f, m, style = s)
            }
            Symbol.REGLER -> {
                // drei Schieberegler – eindeutig „Einstellungen“
                val ys = listOf(0.26f, 0.5f, 0.74f); val knopf = listOf(0.34f, 0.66f, 0.42f)
                ys.forEachIndexed { i, y ->
                    drawLine(farbe, Offset(w * 0.14f, w * y), Offset(w * 0.86f, w * y), s.width, StrokeCap.Round)
                    drawCircle(Color(0xFF0A0F14), w * 0.095f, Offset(w * knopf[i], w * y))
                    drawCircle(farbe, w * 0.095f, Offset(w * knopf[i], w * y), style = s)
                }
            }
            Symbol.UHR -> {
                drawCircle(farbe, w * 0.40f, m, style = s)
                drawLine(farbe, m, m + Offset(0f, -w * 0.22f), s.width, StrokeCap.Round)
                drawLine(farbe, m, m + Offset(w * 0.16f, w * 0.08f), s.width, StrokeCap.Round)
            }
            Symbol.ZURUECK -> {
                drawLine(farbe, Offset(w * 0.62f, w * 0.2f), Offset(w * 0.32f, w * 0.5f), s.width, StrokeCap.Round)
                drawLine(farbe, Offset(w * 0.32f, w * 0.5f), Offset(w * 0.62f, w * 0.8f), s.width, StrokeCap.Round)
            }
            Symbol.WLAN -> for (i in 1..3) drawArc(farbe, 225f, 90f, false, Offset(w / 2 - i * w * 0.14f, w * 0.78f - i * w * 0.14f), Size(i * w * 0.28f, i * w * 0.28f), style = s)
            Symbol.HAUS -> {
                drawLine(farbe, Offset(w * 0.15f, w * 0.48f), Offset(w * 0.5f, w * 0.18f), s.width, StrokeCap.Round)
                drawLine(farbe, Offset(w * 0.5f, w * 0.18f), Offset(w * 0.85f, w * 0.48f), s.width, StrokeCap.Round)
                drawRect(farbe, Offset(w * 0.26f, w * 0.44f), Size(w * 0.48f, w * 0.38f), style = s)
            }
            Symbol.WELT -> {
                drawCircle(farbe, w * 0.38f, m, style = s)
                drawOval(farbe, Offset(w * 0.32f, w * 0.12f), Size(w * 0.36f, w * 0.76f), style = s)
                drawLine(farbe, Offset(w * 0.12f, w * 0.5f), Offset(w * 0.88f, w * 0.5f), s.width)
            }
        }
    }
}

private val Int.sp get() = androidx.compose.ui.unit.TextUnit(this.toFloat(), androidx.compose.ui.unit.TextUnitType.Sp)

