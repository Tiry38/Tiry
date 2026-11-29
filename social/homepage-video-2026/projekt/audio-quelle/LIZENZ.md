# Tonspur Velocenter-Reel 2026 – Herkunft und Lizenzen

Stand: 29.11.2026. Alle Dateien in `projekt/public/audio/` sind in diesem Ordner per Skript entstanden
und lassen sich jederzeit neu erzeugen. Es wurden **keine** Musikstücke, Loops oder Geräusch-Samples
aus dem Netz heruntergeladen. Keine Sprache, keine Stimme.

## Kurzfassung

| Datei | Entstehung | Fremdmaterial |
|---|---|---|
| `musik.wav` | eigene Komposition (Noten in `musik.py`), gerendert mit FluidSynth + SoundFont FluidR3_GM, Hall selbst berechnet | nur die Instrumentenklänge der SoundFont FluidR3_GM (MIT-Lizenz) |
| `wind-boe.wav` | reine Synthese (gefiltertes rosa Rauschen) – `geraeusche.py` | keins |
| `laub-rascheln.wav` | reine Synthese (Rausch-Grund + synthetische Knister-Impulse) | keins |
| `freilauf.wav` | reine Synthese (Klick-Impulse mit abnehmender Rate) | keins |
| `klick.wav` | reine Synthese (gedämpfte Sinustöne + kurzer Rausch-Transient) | keins |
| `whoosh.wav` | reine Synthese (Rauschen mit wanderndem Bandpass) | keins |
| `glitzer.wav` | reine Synthese (inharmonische Glöckchen-Partialtöne) | keins |

## Musik (`musik.wav`)

- **Komposition:** selbst erstellt (Claude im Auftrag von Tiry / Velocenter Hessert), Noten stehen als
  Python-Daten in `musik.py` und werden mit `mido` als MIDI geschrieben. D-Dur, 80 BPM, 4/4,
  13 Takte à 3,0 s + 1,5 s Ausklang = 40,5 s.
- **Klangerzeugung:** FluidSynth 2.3.4 (Programm, LGPL – die Lizenz des Programms betrifft die
  erzeugten Audiodateien nicht) mit der SoundFont **FluidR3_GM** (Instrumente: Acoustic Grand Piano,
  String Ensemble 2, Celesta). FluidSynth-eigener Hall/Chorus ist ausgeschaltet.
- **Hall:** Faltungshall mit einer in `musik.py` selbst berechneten Impulsantwort (Rauschen mit
  exponentiellem Abklingen, RT60 ≈ 2,6 s) – keine fremde Impulsantwort.
- **Mastering:** Filter, Ausblendung ab 37,5 s, Normalisierung auf −1,5 dBFS Spitze (True Peak −1,5 dBFS).

### SoundFont-Lizenz (Beleg)

- Name: **FluidR3_GM** („Fluid (R3) General MIDI SoundFont“), Autor Frank Wen
- Quelle: Debian/Ubuntu-Paket **`fluid-soundfont-gm`**, Version 3.1-5.3 (`apt-get install fluid-soundfont-gm`)
- Datei: `/usr/share/sounds/sf2/FluidR3_GM.sf2` (MD5 `af289497caf8c76d97fdc67ec8409f05`)
- Lizenzdatei: `/usr/share/doc/fluid-soundfont-gm/copyright`
- Lizenz: **MIT-Lizenz** – erlaubt ausdrücklich Nutzung, Veränderung, Veröffentlichung und Verkauf,
  also auch kommerzielle Werbung.

Belegzeilen aus `/usr/share/doc/fluid-soundfont-gm/copyright`:

> Copyright © 2000-2002, 2008 Frank Wen

> From README: "I hereby release Fluid under the MIT license, as described in COPYING."

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
> associated documentation files (the "Software"), to deal in the Software without restriction,
> including without limitation the rights to use, copy, modify, merge, publish, distribute,
> sublicense, and/or sell copies of the Software, […]

Hinweis: Die MIT-Bedingung („copyright notice … shall be included in all copies or substantial
portions of the Software“) betrifft die Weitergabe der SoundFont selbst. Die SoundFont wird mit dem
Video nicht weitergegeben, nur damit gespielte Musik. Wer ganz sicher gehen will, kann in der
Beschreibung/im Impressum vermerken: „Klavierklang: FluidR3_GM SoundFont © Frank Wen, MIT-Lizenz“.

## Geräusche (`geraeusche.py`)

Alle sechs Geräusche sind vollständig mit numpy/scipy aus Zufallsrauschen und Sinusschwingungen
berechnet (Zufallsgenerator mit festem Startwert 2026 → bei jedem Lauf identisch). Kein Sample,
keine Aufnahme, kein Download. `laub-rascheln.wav` ist zirkulär erzeugt und daher nahtlos loopbar.

## Neu erzeugen

```bash
apt-get install -y fluidsynth fluid-soundfont-gm
pip install mido numpy scipy soundfile        # für pruefen.py zusätzlich: librosa matplotlib
python3 musik.py         # -> ../public/audio/musik.wav
python3 geraeusche.py    # -> ../public/audio/*.wav (6 Geräusche)
python3 pruefen.py       # -> pruefung/musik_pruefung.png + Onset-Prüfung der Taktanfänge
```
