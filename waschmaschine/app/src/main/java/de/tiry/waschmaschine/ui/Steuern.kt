package de.tiry.waschmaschine.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.ui.draw.clip
import androidx.compose.animation.core.animateFloat
import androidx.compose.ui.text.withStyle
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.tiry.waschmaschine.logik.Texte
import de.tiry.waschmaschine.protokoll.GeraeteProfil

data class Auftrag(val name: String, val programm: Int, val optionen: Map<Int, Long>)

/** Programm + Temperatur + Schleudern + Endzeit. Was die Maschine nicht erlaubt, lehnt sie ab – die App sagt dann klar warum. */
@Composable
fun Steuern(profil: GeraeteProfil, fernstartErlaubt: Boolean, zurueck: () -> Unit, starten: (Auftrag) -> Unit, merken: (Auftrag) -> Unit, verfuegbar: (Int) -> Boolean = { true }) {
    val programme = programmListe(profil, verfuegbar)
    var wahl by remember { mutableStateOf(0) }
    val tempUid = profil.merkmale.entries.firstOrNull { it.value.name.endsWith("Washer.Option.Temperature") }?.key
    val schlUid = profil.merkmale.entries.firstOrNull { it.value.name.endsWith("Washer.Option.SpinSpeed") }?.key
    val tempAn = tempUid != null && verfuegbar(tempUid)
    val temps = tempUid?.takeIf { tempAn }?.let { profil.merkmale[it]?.werte }?.entries?.map { it.key to Texte.temperatur(it.value) }.orEmpty()
    // Nur Drehzahlen, die DIESE Maschine kann: WM14… = max. 1400 U/min (BSH-Enum enthält alle Modelle bis 1600)
    val maxU = maxSchleudern(profil)
    val schl = schlUid?.let { profil.merkmale[it]?.werte }?.entries
        ?.filter { e -> val u = Regex("(\\d{3,4})").find(e.value.substringAfterLast('.'))?.value?.toIntOrNull(); u == null || maxU == null || u <= maxU }
        ?.sortedByDescending { e -> Regex("(\\d{3,4})").find(e.value.substringAfterLast('.'))?.value?.toIntOrNull() ?: -1 }
        ?.map { it.key to Texte.schleudern(it.value) }.orEmpty()
    var t by remember { mutableStateOf(-1) }; var s by remember { mutableStateOf(-1) }

    fun auftrag(): Auftrag? {
        val (p, name) = programme.getOrNull(wahl) ?: return null
        val o = LinkedHashMap<Int, Long>()
        if (tempUid != null && t >= 0 && (p.optionen.isEmpty() || tempUid in p.optionen)) o[tempUid] = temps[t].first.toLong()
        if (schlUid != null && s >= 0 && (p.optionen.isEmpty() || schlUid in p.optionen)) o[schlUid] = schl[s].first.toLong()
        val titel = listOfNotNull(name, temps.getOrNull(t)?.second, schl.getOrNull(s)?.second).joinToString(" · ")
        return Auftrag(titel, p.uid, o)
    }

    Flaeche(Modifier.background(Farbe.Grund)) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).verticalScroll(rememberScrollState())) {
            Row(Modifier.padding(start = 8.dp, top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                SymbolTaste(Symbol.ZURUECK, "Zurück", onClick = zurueck)
                Text("Programm wählen", style = Schrift.Titel, modifier = Modifier.padding(start = 4.dp))
            }
            Column(Modifier.padding(horizontal = 20.dp)) {
                Spacer(Modifier.height(16.dp))
                // Programme als ruhige Liste, ausgewähltes deutlich markiert
                Column(Modifier.fillMaxWidth().clip(Rund).background(Farbe.Flaeche).padding(6.dp)) {
                    programme.forEachIndexed { i, (_, name) ->
                        val an = i == wahl
                        Row(
                            Modifier.fillMaxWidth().clip(RundKlein).background(if (an) Farbe.Flaeche2 else Farbe.Flaeche)
                                .clickable(role = Role.RadioButton) { wahl = i }.defaultMinSize(minHeight = 52.dp).padding(horizontal = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(name, style = Schrift.Text.copy(fontSize = 17.sp, fontWeight = androidx.compose.ui.text.font.FontWeight(if (an) 600 else 400)), modifier = Modifier.weight(1f))
                            Box(Modifier.size(22.dp).clip(androidx.compose.foundation.shape.CircleShape).background(if (an) Farbe.Akzent else Farbe.Flaeche2), contentAlignment = Alignment.Center) {
                                if (an) Box(Modifier.size(8.dp).clip(androidx.compose.foundation.shape.CircleShape).background(Farbe.AufAkzent))
                            }
                        }
                    }
                }
                if (temps.isNotEmpty()) {
                    Spacer(Modifier.height(22.dp)); Abschnitt("Temperatur")
                    Auswahlzeile(listOf("Standard" to (t < 0)) + temps.mapIndexed { i, x -> x.second to (i == t) }) { t = it - 1 }
                }
                if (schl.isNotEmpty()) {
                    Spacer(Modifier.height(18.dp)); Abschnitt("Schleudern")
                    Auswahlzeile(listOf("Standard" to (s < 0)) + schl.mapIndexed { i, x -> x.second to (i == s) }) { s = it - 1 }
                }
                Text("Die Laufzeit bestimmt das Programm.", style = Schrift.Klein, modifier = Modifier.padding(top = 12.dp))
                Spacer(Modifier.height(22.dp))
                Gruppe { Fernstartfeld(fernstartErlaubt) }
                Spacer(Modifier.height(16.dp))
                Haupttaste("Starten", aktiv = fernstartErlaubt) { auftrag()?.let(starten) }
                Spacer(Modifier.height(4.dp))
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { Textaktion("Als Favorit merken", farbe = Farbe.Nebel) { auftrag()?.let(merken) } }
                Spacer(Modifier.height(28.dp))
            }
        }
    }
}


/** Höchste Schleuderdrehzahl aus der Modellnummer: WM14… → 1400, WM16… → 1600. */
fun maxSchleudern(p: GeraeteProfil): Int? =
    Regex("WM(\\d{2})").find(p.vib.ifEmpty { p.haId })?.groupValues?.get(1)?.toIntOrNull()?.times(100)

/** Live-Anzeige: Darf die App starten? Wenn nein: genau zeigen, welche Taste kurz zu drücken ist. */
@Composable
fun Fernstartfeld(erlaubt: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Punkt(if (erlaubt) Farbe.Akzent else Farbe.Nebel)
        Spacer(Modifier.width(10.dp))
        Text(if (erlaubt) "Fernstart freigegeben – du kannst starten" else "Fernstart an der Maschine noch aus", style = Schrift.Wert.copy(fontSize = 16.sp, color = if (erlaubt) Farbe.Akzent else Farbe.Tinte))
    }
    if (erlaubt) return
    Spacer(Modifier.height(14.dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        Tastenfeld(Modifier.size(104.dp))
        Spacer(Modifier.width(16.dp))
        Column(Modifier.weight(1f)) {
            Text("1. Wäsche rein, Tür zu.", style = Schrift.Text.copy(fontSize = 14.sp, lineHeight = 20.sp))
            Text("2. Drehwähler auf ein Programm.", style = Schrift.Text.copy(fontSize = 14.sp, lineHeight = 20.sp))
            Text(fettText("3. Handy-Taste **kurz** antippen – das Symbol leuchtet."), style = Schrift.Text.copy(fontSize = 14.sp, lineHeight = 20.sp))
        }
    }
    Text("Tür öffnen, Ausschalten oder Stromausfall schalten den Fernstart wieder aus.", style = Schrift.Klein.copy(fontSize = 13.sp), modifier = Modifier.padding(top = 10.dp))
}

/** Die vier Touch-Felder der WM14UR5EM2 nachgezeichnet – die Handy-Taste (oben links) blinkt im Akzent. */
@Composable
private fun Tastenfeld(modifier: Modifier) {
    val puls = androidx.compose.animation.core.rememberInfiniteTransition(label = "puls")
    val a by puls.animateFloat(0.35f, 1f, androidx.compose.animation.core.infiniteRepeatable(androidx.compose.animation.core.tween(700), androidx.compose.animation.core.RepeatMode.Reverse), label = "a")
    androidx.compose.foundation.Canvas(modifier.background(Farbe.Tiefe).border(1.dp, Farbe.Linie).padding(10.dp)) {
        val g = size.width / 2f; val k = g * 0.84f
        for (i in 0..3) {
            val x = (i % 2) * g + (g - k) / 2; val y = (i / 2) * g + (g - k) / 2
            val an = i == 0
            drawRect(if (an) Farbe.Akzent.copy(alpha = a) else androidx.compose.ui.graphics.Color(0x55EAF0F3), androidx.compose.ui.geometry.Offset(x, y), androidx.compose.ui.geometry.Size(k, k), style = androidx.compose.ui.graphics.drawscope.Stroke(k * 0.06f))
            val c = androidx.compose.ui.geometry.Offset(x + k / 2, y + k / 2)
            val farbe = if (an) Farbe.Akzent.copy(alpha = a) else androidx.compose.ui.graphics.Color(0x77EAF0F3)
            when (i) {
                0 -> { // Handy mit Wellen
                    drawRect(farbe, c + androidx.compose.ui.geometry.Offset(-k * 0.2f, -k * 0.25f), androidx.compose.ui.geometry.Size(k * 0.26f, k * 0.5f), style = androidx.compose.ui.graphics.drawscope.Stroke(k * 0.06f))
                    drawArc(farbe, -60f, 120f, false, c + androidx.compose.ui.geometry.Offset(-k * 0.05f, -k * 0.22f), androidx.compose.ui.geometry.Size(k * 0.36f, k * 0.36f), style = androidx.compose.ui.graphics.drawscope.Stroke(k * 0.05f))
                }
                1 -> drawCircle(farbe, k * 0.16f, c, style = androidx.compose.ui.graphics.drawscope.Stroke(k * 0.06f))
                2 -> drawRect(farbe, c + androidx.compose.ui.geometry.Offset(-k * 0.22f, -k * 0.08f), androidx.compose.ui.geometry.Size(k * 0.44f, k * 0.2f), style = androidx.compose.ui.graphics.drawscope.Stroke(k * 0.06f))
                else -> drawCircle(farbe, k * 0.05f, c)
            }
        }
    }
}

private fun fettText(t: String) = androidx.compose.ui.text.buildAnnotatedString {
    t.split("**").forEachIndexed { i, teil -> if (i % 2 == 1) withStyle(androidx.compose.ui.text.SpanStyle(fontWeight = androidx.compose.ui.text.font.FontWeight(700), color = Farbe.Akzent)) { append(teil) } else append(teil) }
}


/**
 * Programme DIESER Maschine: aus der Gerätebeschreibung; fehlen dort welche, aus ihrer eigenen
 * FeatureMapping (die BSH pro Gerät liefert). Was die Maschine live als nicht verfügbar meldet, fällt weg.
 */
fun programmListe(profil: GeraeteProfil, verfuegbar: (Int) -> Boolean = { true }): List<Pair<de.tiry.waschmaschine.protokoll.ProgrammInfo, String>> {
    val ausBeschreibung = profil.programme.associateBy { it.uid }
    val alle = profil.merkmale.entries
        .filter { (_, m) -> m.name.contains(".Program.") && !m.name.contains("Favorite") && !m.name.contains(".Program.Root") }
        .map { (u, _) -> ausBeschreibung[u] ?: de.tiry.waschmaschine.protokoll.ProgrammInfo(u) }
    return (profil.programme + alle).distinctBy { it.uid }
        .filter { verfuegbar(it.uid) }
        .mapNotNull { p -> profil.merkmale[p.uid]?.let { p to Texte.programm(it.name) } }
        .distinctBy { it.second }
}
