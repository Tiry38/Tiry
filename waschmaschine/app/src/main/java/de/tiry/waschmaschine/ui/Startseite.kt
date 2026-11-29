package de.tiry.waschmaschine.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.tiry.waschmaschine.logik.Status
import de.tiry.waschmaschine.logik.Texte
import de.tiry.waschmaschine.logik.Tuer
import de.tiry.waschmaschine.logik.Weg
import de.tiry.waschmaschine.logik.WegEntscheidung
import de.tiry.waschmaschine.logik.Zustand
import de.tiry.waschmaschine.speicher.Favorit
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class StartAktionen(
    val pause: () -> Unit = {}, val fortsetzen: () -> Unit = {}, val abbrechen: () -> Unit = {},
    val steuern: () -> Unit = {}, val favorit: (Favorit) -> Unit = {}, val verlauf: () -> Unit = {}, val einstellungen: () -> Unit = {},
)

/** Kopfzeile: Verbindung links (immer sichtbar), Verlauf + Einstellungen als Symbole rechts. */
@Composable
fun Kopf(weg: WegEntscheidung, verbindet: Boolean, aktionen: StartAktionen) {
    Column(Modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.clip(RundKlein).background(Farbe.Flaeche).padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                SymbolBild(if (weg.weg == Weg.UNTERWEGS) Symbol.WELT else Symbol.HAUS, Modifier.size(16.dp), if (weg.weg == Weg.KEINER) Farbe.Nebel else Farbe.Akzent)
                Spacer(Modifier.width(8.dp))
                Text(if (verbindet && weg.weg == Weg.KEINER) "Verbinde …" else weg.weg.wort, style = Schrift.Klein.copy(color = if (weg.weg == Weg.KEINER) Farbe.Nebel else Farbe.Tinte))
            }
            Spacer(Modifier.weight(1f))
            SymbolTaste(Symbol.UHR, "Verlauf", onClick = aktionen.verlauf)
            SymbolTaste(Symbol.REGLER, "Einstellungen", onClick = aktionen.einstellungen)
        }
        if (weg.weg == Weg.KEINER && weg.hinweis != null) {
            Text(weg.hinweis, style = Schrift.Text.copy(fontSize = 14.sp, lineHeight = 20.sp), modifier = Modifier.padding(top = 10.dp, end = 12.dp))
        }
    }
}

@Composable
fun Wegleiste(weg: WegEntscheidung, verbindet: Boolean, @Suppress("UNUSED_PARAMETER") modell: String) = Kopf(weg, verbindet, StartAktionen())

@Composable
fun Startseite(
    z: Zustand?, weg: WegEntscheidung, verbindet: Boolean, modell: String, favoriten: List<Favorit>,
    jetztMs: Long = System.currentTimeMillis(), aktionen: StartAktionen = StartAktionen(),
) {
    val status = z?.status ?: Status.AUS
    var sicher by remember { mutableStateOf(false) }
    Flaeche(Modifier.background(Farbe.Grund)) {
        BoxWithConstraints(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
            val trommel = maxWidth * 0.86f
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
                Kopf(weg, verbindet, aktionen)
                Spacer(Modifier.height(12.dp))
                // Bullauge – ganz sichtbar, ruhig mittig über dem Inhalt
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Trommel(status, z?.fortschritt?.div(100f), z?.restSek, Modifier.requiredSize(trommel))
                }
                Column(Modifier.padding(horizontal = 20.dp)) {
                    Spacer(Modifier.height(20.dp))
                    // Status + Restzeit: läuft → „Läuft · noch“ + große Minuten; sonst großes Wort + Zusatz
                    val rest = z?.restSek?.takeIf { z.laeuftGerade && it > 0 }
                    if (rest != null) Text(statusSatz(status, z), style = Schrift.Klein.copy(fontSize = 15.sp))
                    AnimatedContent(rest?.let { (it + 59) / 60 }, transitionSpec = {
                        (slideInVertically(spring(0.8f, 300f)) { -it / 4 } + fadeIn()) togetherWith (slideOutVertically(spring(0.8f, 300f)) { it / 4 } + fadeOut())
                    }, label = "rest") { min ->
                        Row(verticalAlignment = Alignment.Bottom) {
                            if (min == null) Text(grosswort(status), style = Schrift.Zahl.copy(fontSize = 56.sp, lineHeight = 60.sp, letterSpacing = (-2).sp, color = if (status == Status.FEHLER || status == Status.FERTIG) Farbe.Akzent else Farbe.Tinte))
                            else {
                                Text(if (min >= 60) "${min / 60}:${(min % 60).toString().padStart(2, '0')}" else "$min", style = Schrift.Zahl)
                                Text(if (min >= 60) " Std" else " Min", style = Schrift.Wert.copy(color = Farbe.Nebel), modifier = Modifier.padding(bottom = 14.dp))
                            }
                        }
                    }
                    if (rest == null) zusatz(status, z)?.let { Text(it, style = Schrift.Text.copy(color = Farbe.Nebel)) }
                    z?.fertigUm(jetztMs)?.let { um ->
                        Text("Fertig um ${SimpleDateFormat("HH:mm", Locale.GERMANY).format(Date(um))} Uhr", style = Schrift.Wert.copy(color = Farbe.Akzent))
                    }
                    z?.startInSek?.let { Text("Startet in ${Texte.dauer(it)}", style = Schrift.Wert) }
                    Spacer(Modifier.height(20.dp))

                    // Meldung der Maschine – klar abgesetzt
                    if (!z?.fehler.isNullOrEmpty()) {
                        Gruppe(Modifier.padding(bottom = 12.dp)) {
                            Text("Die Maschine meldet", style = Schrift.Klein.copy(color = Farbe.Akzent))
                            z!!.fehler.forEach { Text(Texte.fehler(it), style = Schrift.Text, modifier = Modifier.padding(top = 4.dp)) }
                        }
                    }

                    // Angaben – eine ruhige Gruppe, zwei Spalten
                    Gruppe {
                        Angabe("Programm", z?.programm ?: "—")
                        Spacer(Modifier.height(14.dp))
                        Row {
                            val temp = z?.temperatur?.takeIf { z.programm != "Eco 40-60" }
                            Angabe("Temperatur", temp ?: "—", Modifier.weight(1f))
                            Angabe("Schleudern", z?.schleudern ?: "—", Modifier.weight(1f))
                        }
                        Spacer(Modifier.height(14.dp))
                        Row {
                            Angabe("Fortschritt", z?.fortschritt?.takeIf { z.laeuftGerade || z.status == Status.FERTIG }?.let { "$it %" } ?: "—", Modifier.weight(1f))
                            Angabe("Tür", (z?.tuer?.wort ?: "—").replaceFirstChar { it.uppercase() }, Modifier.weight(1f), hervor = z?.tuer == Tuer.OFFEN && status == Status.FERTIG)
                        }
                    }
                    Spacer(Modifier.height(16.dp))

                    // Handlungen
                    when (status) {
                        Status.LAEUFT -> Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Haupttaste("Pause", Modifier.weight(1f), dunkel = true, onClick = aktionen.pause)
                            Nebentaste(if (sicher) "Wirklich?" else "Abbrechen", Modifier.weight(1f), warnend = sicher) { if (sicher) { sicher = false; aktionen.abbrechen() } else sicher = true }
                        }
                        Status.PAUSE -> Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Haupttaste("Weiter", Modifier.weight(1f), onClick = aktionen.fortsetzen)
                            Nebentaste(if (sicher) "Wirklich?" else "Abbrechen", Modifier.weight(1f), warnend = sicher) { if (sicher) { sicher = false; aktionen.abbrechen() } else sicher = true }
                        }
                        else -> Haupttaste("Programm wählen", aktiv = z != null, onClick = aktionen.steuern)
                    }

                    // Favoriten: ein Tipp startet
                    if (favoriten.isNotEmpty() && status != Status.LAEUFT && status != Status.PAUSE) {
                        Spacer(Modifier.height(24.dp))
                        Abschnitt("Favoriten")
                        favoriten.take(4).forEach { f ->
                            Row(
                                Modifier.fillMaxWidth().padding(bottom = 8.dp).clip(Rund).background(Farbe.Flaeche)
                                    .clickable(role = Role.Button) { aktionen.favorit(f) }.defaultMinSize(minHeight = 56.dp).padding(horizontal = 18.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(f.name, style = Schrift.Text, modifier = Modifier.weight(1f))
                                Text("Starten", style = Schrift.Klein.copy(color = Farbe.Akzent))
                            }
                        }
                    }
                    Spacer(Modifier.height(32.dp))
                }
            }
        }
    }
}

private fun statusSatz(s: Status, z: Zustand?) = when (s) {
    Status.LAEUFT -> if ((z?.restSek ?: 0) > 0) "Läuft · noch" else "Waschgang läuft"
    Status.PAUSE -> if ((z?.restSek ?: 0) > 0) "Pausiert · noch" else "Pausiert"
    Status.FERTIG -> "Fertig – Wäsche kann raus"
    Status.FEHLER -> "Gestoppt"
    Status.BEREIT -> if (z?.fernstartErlaubt == true) "Bereit · Fernstart freigegeben" else "Bereit"
    Status.AUS -> "Ausgeschaltet"
}

private fun zusatz(s: Status, z: Zustand?): String? = when (s) {
    Status.FERTIG -> "Wäsche kann raus"
    Status.BEREIT -> if (z?.fernstartErlaubt == true) "Fernstart freigegeben – du kannst starten" else null
    Status.AUS -> "Maschine ist ausgeschaltet"
    Status.FEHLER -> "Die Maschine hat angehalten"
    else -> null
}

private fun grosswort(s: Status) = when (s) {
    Status.AUS -> "Aus"; Status.BEREIT -> "Bereit"; Status.FERTIG -> "Fertig"; Status.FEHLER -> "Angehalten"
    Status.PAUSE -> "Pause"; Status.LAEUFT -> "Läuft"
}
