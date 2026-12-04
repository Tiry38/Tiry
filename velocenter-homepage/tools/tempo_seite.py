#!/usr/bin/env python3
"""Tempo im Seitenaufbau (Tempo-Notdienst 04.12.2026, Tiry: „unter 80 % gut nicht zufrieden“).
Läuft in live_bauen.py VOR tempo_vorrang.py. Aussehen, Texte, Bilder, Animationen bleiben gleich – nur Reihenfolge.

Schriften nach dem Hauptbild (Startseite + E-Dreiräder, SCHRIFT_NACH): Bei Slow-4G teilt der Browser die Leitung gleichmäßig auf
   alle laufenden Anfragen auf. Die zwei Schriften (65 KB) liefen parallel zum Hauptbild und kamen fast gleichzeitig an –
   der Schriftwechsel zwang dann noch zu einem kompletten Neu-Layout, bevor das Hauptbild gezeichnet wurde.
   Jetzt werden die zwei @font-face-Regeln erst eingehängt, wenn das Hauptbild geladen ist (Rückfall: Seite geladen
   oder 4 s). Bis dahin steht die Ersatzschrift da – wie bisher schon in den ersten ~2,5 s. Endbild identisch.
   Gemessen (Handy, Slow-4G, CPU 4×, je 6× im Wechsel): Start 2568 → 2288 ms, E-Dreiräder 2816 → 2432 ms, CLS unverändert.
   Verworfen: Schriften VORAB laden (preload) – E-Dreiräder −100 ms, alle anderen Seiten +110–280 ms; späte Stilblöcke
   (hgMobKopf, bandKlarlack) in den Kopf – i:SY +128 ms, E-Dreiräder ohne Gewinn.
Aufruf: python3 tools/tempo_seite.py <live-ordner>"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tempo_vorrang import SEITEN, erstes_bild  # noqa: E402

ZIEL = sys.argv[1] if __name__ == '__main__' else None
SCHRIFT_NACH = {'', 'e-dreiraeder'}  # '' = Startseite
SCHRIFTEN = re.compile(r'@font-face\{font-family:"(?:Outfit|Sora)";[^}]*\}')


def schrift_nach_hauptbild(s, view):
    b = erstes_bild(s, view)
    ff = SCHRIFTEN.findall(s)
    if not b or len(ff) != 2:
        return s
    pos, t = b
    s = s[:pos] + t.replace('<img', '<img data-hauptbild', 1) + s[pos + len(t):]
    for x in ff:
        s = s.replace(x, '', 1)
    js = ('<script>(function(){var d=0;function go(){if(d)return;d=1;var s=document.createElement("style");s.id="schriften";'
          's.textContent=' + json.dumps(''.join(ff)) + ';document.head.appendChild(s)}'
          'function h(e){var t=e.target;if(t&&t.hasAttribute&&t.hasAttribute("data-hauptbild"))go()}'
          'document.addEventListener("load",h,true);document.addEventListener("error",h,true);'
          'addEventListener("load",go);setTimeout(go,4000)})()</script>\n')
    vp = re.search(r'<meta name="viewport"[^>]*>\n', s)
    return s[:vp.end()] + js + s[vp.end():]


def main(ziel):
    m = 0
    for pfad, view in SEITEN.items():
        f = os.path.join(ziel, pfad, 'index.html') if pfad else os.path.join(ziel, 'index.html')
        if not os.path.isfile(f):
            continue
        s = open(f, encoding='utf-8').read()
        neu = s
        if pfad in SCHRIFT_NACH:
            x = schrift_nach_hauptbild(neu, view)
            m += x != neu
            neu = x
        if neu != s:
            open(f, 'w', encoding='utf-8').write(neu)
    print(f'Tempo-Seite: {m} Seiten mit Schriften nach dem Hauptbild')


if __name__ == '__main__':
    main(ZIEL)
