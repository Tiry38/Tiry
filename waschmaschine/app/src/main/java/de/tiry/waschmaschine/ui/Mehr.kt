package de.tiry.waschmaschine.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.tiry.waschmaschine.logik.PopupEinstellungen
import de.tiry.waschmaschine.speicher.VerlaufEintrag
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
private fun Seitenkopf(titel: String, zurueck: () -> Unit) {
    Row(Modifier.padding(start = 8.dp, top = 6.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        SymbolTaste(Symbol.ZURUECK, "Zurück", onClick = zurueck)
        Text(titel, style = Schrift.Titel, modifier = Modifier.padding(start = 4.dp))
    }
}

@Composable
fun Verlauf(eintraege: List<VerlaufEintrag>, zurueck: () -> Unit) {
    val tag = SimpleDateFormat("EEEE, d. MMMM", Locale.GERMANY); val uhr = SimpleDateFormat("HH:mm", Locale.GERMANY)
    Flaeche(Modifier.background(Farbe.Grund)) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).verticalScroll(rememberScrollState())) {
            Seitenkopf("Verlauf", zurueck)
            Column(Modifier.padding(horizontal = 20.dp)) {
                if (eintraege.isEmpty()) Text("Noch kein Waschgang aufgezeichnet. Der erste fertige erscheint hier.", style = Schrift.Text.copy(color = Farbe.Nebel), modifier = Modifier.padding(top = 8.dp))
                var letzterTag = ""
                eintraege.forEach { e ->
                    val t = tag.format(Date(e.endeMs))
                    if (t != letzterTag) { Abschnitt(t, Modifier.padding(top = 16.dp)); letzterTag = t }
                    Row(Modifier.fillMaxWidth().padding(bottom = 8.dp).clip(Rund).background(Farbe.Flaeche).padding(horizontal = 18.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(e.programm, style = Schrift.Wert.copy(fontSize = 17.sp))
                            val d = e.startMs?.let { ((e.endeMs - it) / 60000).toString() + " Min" }
                            Text(listOfNotNull(e.temperatur, e.schleudern, d).joinToString(" · "), style = Schrift.Klein, modifier = Modifier.padding(top = 2.dp))
                        }
                        Text("${uhr.format(Date(e.endeMs))} Uhr", style = Schrift.Klein.copy(color = Farbe.Tinte))
                    }
                }
                Spacer(Modifier.height(30.dp))
            }
        }
    }
}

data class FremdApp(val gefunden: Boolean, val popupsAus: () -> Unit, val entfernen: () -> Unit)

@Composable
fun Einstellungen(
    e: PopupEinstellungen, aendern: (PopupEinstellungen) -> Unit, zurueck: () -> Unit,
    unterwegsEingerichtet: Boolean, unterwegsEinrichten: () -> Unit, geraetNeu: () -> Unit, adresse: String?,
    diagnose: () -> Unit = {},
    updateSuchen: () -> Unit = {},
    version: String = "",
    homeConnect: FremdApp = FremdApp(false, {}, {}),
) {
    Flaeche(Modifier.background(Farbe.Grund)) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).verticalScroll(rememberScrollState())) {
            Seitenkopf("Einstellungen", zurueck)
            Column(Modifier.padding(horizontal = 20.dp)) {
                Abschnitt("Pop-ups", Modifier.padding(top = 8.dp))
                Gruppe {
                    Schalter("Wäsche ist fertig", e.fertig) { aendern(e.copy(fertig = it)) }
                    Schalter("Wäsche liegt seit 30 Minuten drin", e.waescheWartet) { aendern(e.copy(waescheWartet = it)) }
                    Schalter("Fehler der Maschine", e.fehler) { aendern(e.copy(fehler = it)) }
                    Schalter("Verbindung verloren", e.verbindungWeg) { aendern(e.copy(verbindungWeg = it)) }
                    Schalter("Noch 10 Minuten", e.nochZehn) { aendern(e.copy(nochZehn = it)) }
                }

                Abschnitt("Doppelte Pop-ups vermeiden", Modifier.padding(top = 24.dp))
                Gruppe {
                    if (homeConnect.gefunden) {
                        Text("Die Home-Connect-App meldet sich zusätzlich. Ihre Meldungen ausschalten – oder die App ganz entfernen, sie wird nicht mehr gebraucht.", style = Schrift.Text.copy(fontSize = 15.sp, lineHeight = 22.sp))
                        Spacer(Modifier.height(14.dp))
                        Haupttaste("Home-Connect-Pop-ups ausschalten", dunkel = true, onClick = homeConnect.popupsAus)
                        Spacer(Modifier.height(8.dp))
                        Nebentaste("Home-Connect-App entfernen", Modifier.fillMaxWidth(), onClick = homeConnect.entfernen)
                        Text("Im nächsten Fenster den Schalter „Benachrichtigungen“ ausschalten. Deine Kopplung bleibt im Konto, diese App arbeitet weiter.", style = Schrift.Klein.copy(fontSize = 13.sp), modifier = Modifier.padding(top = 10.dp))
                    } else Text("Keine Home-Connect-App auf diesem Handy – es kommen nur die Pop-ups dieser App.", style = Schrift.Text.copy(fontSize = 15.sp, color = Farbe.Nebel))
                }

                Abschnitt("Verbindung", Modifier.padding(top = 24.dp))
                Gruppe {
                    Angabe("Maschine im Heimnetz", adresse ?: "wird gesucht")
                    Spacer(Modifier.height(12.dp))
                    Angabe("Unterwegs", if (unterwegsEingerichtet) "Eingerichtet (WireGuard, nur Heimnetz)" else "Noch nicht eingerichtet")
                    Spacer(Modifier.height(14.dp))
                    Nebentaste(if (unterwegsEingerichtet) "FRITZ!Box-Zugang neu einlesen" else "Unterwegs einrichten", Modifier.fillMaxWidth(), onClick = unterwegsEinrichten)
                    Spacer(Modifier.height(8.dp))
                    Nebentaste("Maschine neu koppeln", Modifier.fillMaxWidth(), onClick = geraetNeu)
                }

                Abschnitt("App", Modifier.padding(top = 24.dp))
                Gruppe {
                    Angabe("Version", version)
                    Spacer(Modifier.height(14.dp))
                    Haupttaste("Jetzt nach Update suchen", dunkel = true, onClick = updateSuchen)
                    Spacer(Modifier.height(4.dp))
                    Textaktion("Gerätedaten an Claude schicken (ohne Schlüssel)", farbe = Farbe.Nebel, onClick = diagnose)
                }
                Spacer(Modifier.height(30.dp))
            }
        }
    }
}

@Composable
private fun Schalter(text: String, an: Boolean, wechsel: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().defaultMinSize(minHeight = 52.dp).clickable(role = Role.Switch) { wechsel(!an) }, verticalAlignment = Alignment.CenterVertically) {
        Text(text, style = Schrift.Text.copy(color = if (an) Farbe.Tinte else Farbe.Nebel), modifier = Modifier.weight(1f))
        Box(Modifier.size(width = 50.dp, height = 30.dp).clip(RoundedCornerShape(15.dp)).background(if (an) Farbe.Akzent else Farbe.Flaeche2).padding(4.dp),
            contentAlignment = if (an) Alignment.CenterEnd else Alignment.CenterStart) {
            Box(Modifier.size(22.dp).clip(CircleShape).background(if (an) Farbe.AufAkzent else Farbe.Nebel))
        }
    }
}

/** Nach einem Absturz: Grund anzeigen, mit einem Tipp kopierbar. */
@Composable
fun Absturzbericht(bericht: String, kopieren: () -> Unit, weiter: () -> Unit) {
    Flaeche(Modifier.background(Farbe.Grund)) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp)) {
            Spacer(Modifier.height(24.dp))
            Text("Die App ist abgestürzt", style = Schrift.Titel)
            Text("Bericht kopieren und an Claude schicken – dann ist der Fehler schnell behoben.", style = Schrift.Text.copy(color = Farbe.Nebel), modifier = Modifier.padding(vertical = 12.dp))
            Haupttaste("Bericht kopieren", onClick = kopieren)
            Spacer(Modifier.height(8.dp))
            Nebentaste("Weiter zur App", Modifier.fillMaxWidth(), onClick = weiter)
            Spacer(Modifier.height(18.dp))
            Gruppe { Text(bericht, style = Schrift.Klein.copy(fontSize = 12.sp, lineHeight = 16.sp)) }
            Spacer(Modifier.height(30.dp))
        }
    }
}
