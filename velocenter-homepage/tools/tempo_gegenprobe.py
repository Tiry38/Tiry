#!/usr/bin/env python3
"""Tempo-Gegenprobe (Tiry 02.12.2026): vergleicht zwei gebaute Live-Fassungen (je OHNE Tempo-Regeln gebaut,
die aktuellen Regeln aus tempo_regeln.json werden auf beide gleich angewendet) im Handy-Labortest.
Bestanden nur, wenn die neue Fassung insgesamt schneller ist, keine Seite > 5 % langsamer wird
und keine Seite mehr springt. Schreibt das Ergebnis als JSON nach <bericht> und
„besser=1“ / „ziel=1“ (alle Seiten LCP ≤ 2,5 s, CLS ≤ 0,1) nach $GITHUB_OUTPUT.
Aufruf: python3 tools/tempo_gegenprobe.py <alt-basis> <neu-basis> <bericht.json>"""
import json, os, shutil, sys

T = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, T)
from tempo_test import variante, messen  # noqa: E402
from tempo_waechter import SEITEN, NAME, ZIEL_LCP, ZIEL_CLS, N  # noqa: E402


def mess(basis, reg):
    d = variante(basis, reg)
    try:
        return messen(d, SEITEN, N)
    finally:
        shutil.rmtree(d, ignore_errors=True)


def main():
    alt, neu, bericht = sys.argv[1:4]
    reg = json.load(open(os.path.join(T, 'tempo_regeln.json'), encoding='utf-8'))
    a, b = mess(alt, reg), mess(neu, reg)
    zeilen, schlechter = [], []
    for s in SEITEN:
        x, y = a.get(s), b.get(s)
        if not x or not y:
            schlechter.append(NAME[s] + ' (Messung fehlgeschlagen)'); continue
        if y['lcp'] > x['lcp'] * 1.05 or y['cls'] > x['cls'] + .01:
            schlechter.append(NAME[s])
        zeilen.append(f"{NAME[s]:13} {x['lcp']:5} → {y['lcp']:5} ms · CLS {x['cls']} → {y['cls']}")
    sa = sum(a[s]['lcp'] for s in SEITEN if a.get(s) and b.get(s))
    sb = sum(b[s]['lcp'] for s in SEITEN if a.get(s) and b.get(s))
    besser = not schlechter and sb < sa
    ziel = all(b.get(s) and b[s]['lcp'] <= ZIEL_LCP and b[s]['cls'] <= ZIEL_CLS for s in SEITEN)
    print('\n'.join(zeilen))
    print(f"Summe {sa} → {sb} ms · {'BESSER' if besser else 'NICHT besser: ' + ', '.join(schlechter) if schlechter else 'NICHT besser'} · Ziel {'erreicht' if ziel else 'noch nicht erreicht'}")
    json.dump({'alt': a, 'neu': b, 'besser': besser, 'ziel': ziel, 'schlechter': schlechter},
              open(bericht, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if os.environ.get('GITHUB_OUTPUT'):
        open(os.environ['GITHUB_OUTPUT'], 'a').write(f'besser={int(besser)}\nziel={int(ziel)}\n')


if __name__ == '__main__':
    main()
