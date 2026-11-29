# Tonspur v2 Homepage-Reel: Herkunft und Lizenz

Stand: 29.11.2026. Alle vier Dateien in `projekt/public/audio/v2/` sind **vollständig selbst synthetisiert**,
mit Python-Skripten in diesem Ordner (numpy, scipy, numba, soundfile). Man kann sie jederzeit neu erzeugen.

- **Keine** heruntergeladenen Musikstücke, Loops, Samples, Impulsantworten oder Presets.
- **Keine SoundFont:** FluidR3_GM wurde für v2 **nicht** benutzt. Jeder Klang entsteht aus Oszillatoren und Rauschen.
- Keine Sprache, keine Stimme.
- Die Komposition (Akkorde, Bass, Arpeggio, Gegenmelodie, Schlagzeug-Muster) steht als Daten in `musik.py`
  und wurde für Velocenter Hessert neu geschrieben (von Claude im Auftrag von Tiry).

## Dateien

| Datei | Länge | Entstehung | Fremdmaterial |
|---|---|---|---|
| `musik.wav` | 72,0 s (70 s Musik + 2,0 s Nachhall) | `musik.py`: Komposition + Synthese + Mischung; kleiner Akzent bei 27,5 s = selbst synthetisierter Whoosh (`klaenge.whoosh()`) + leiser Mini-Einschlag | keins |
| `impact.wav` | 2,5 s | `effekte.py` → `klaenge.impact()`: Sub-Boom (Sinus mit fallender Tonhöhe), Körper, Rausch-Transient, gefiltertes Rauschen, kurzer Akkord-Hit, eigener Hall | keins |
| `riser.wav` | 2,5 s, endet am Dateiende | `effekte.py` → `klaenge.riser()`: Rauschen mit steigendem Bandpass + aufsteigender Ton aus zwei verstimmten Sägezähnen mit Filter-Sweep | keins |
| `tick.wav` | 0,12 s | `effekte.py` → `klaenge.tick()`: zwei sehr kurze, gefilterte Rausch-Transienten mit gedämpftem Ton (Mausklick-Gefühl) | keins |

## Skripte

- `dsp.py`: eigene Bausteine. Bandbegrenzter Sägezahn (PolyBLEP, gegen Aliasing), Zustandsvariablen-Filter
  (TPT-SVF) mit veränderlicher Grenzfrequenz, Ping-Pong-Delay, Faltungshall mit **selbst berechneter** Impulsantwort
  (Rauschen, das je Frequenzband unterschiedlich schnell abklingt, plus frühe Reflexionen), Bus-Kompressor,
  True-Peak-Limiter und Lautheitsmessung nach ITU-R BS.1770.
- `klaenge.py`: Instrumente: Fläche (5 verstimmte Sägezähne je Ton), Puls-Bass (Sinus-Sub + gefilterter Sägezahn),
  Pluck-Arpeggio, weiche Lead-Stimme, Kick, Hi-Hat, Clap, Rim. Dazu Einschlag, Riser, Whoosh und Klick.
- `musik.py`: Form, Akkorde, Noten, Mischung und Mastering. Erzeugt `musik.wav`.
- `effekte.py`: erzeugt `impact.wav`, `riser.wav` und `tick.wav`.
- `pruefen.py`: Wellenform- und Spektrogramm-Bilder in `pruefung/`, Lücken, Einschlag-Zeiten und Kick-Raster (librosa).

Neu erzeugen: `cd projekt/audio-quelle/v2 && python3 musik.py && python3 effekte.py && python3 pruefen.py`
(die Zufallszahlen haben feste Startwerte, das Ergebnis ist also gleich).

## Benutzte Programme

numpy, scipy, numba, soundfile, librosa und matplotlib (nur für die Prüfung) sowie ffmpeg/ffprobe (nur zum Messen)
sind Werkzeuge. Ihre Lizenzen (BSD, MIT, ISC, LGPL) gelten für die Programme selbst, nicht für die damit erzeugten
Audiodateien. Die Dateien sind daher frei für Werbung auf Instagram und Facebook nutzbar.
Es gibt keine Rechte Dritter und es ist keine Namensnennung nötig.
