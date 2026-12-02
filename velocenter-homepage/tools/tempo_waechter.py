#!/usr/bin/env python3
"""Tempo-Wächter (Tiry 30.11.2026): „Die Homepage erkennt selbst, wann es schlecht wird, und sucht eine Lösung –
ohne dass Qualität oder Flüssigkeit leiden.“

Ablauf (läuft wöchentlich in .github/workflows/homepage-tempo.yml):
1. Echte Besucher (tools/tempo_feld.js) + Labortest (Handy, Slow-4G, Prozessor 4×) der aktuellen Regeln.
2. Urteil (Tiry 02.12.2026: „unter 80 % gebe ich mich und auch der Wächter nicht zufrieden“):
   Ziel = mind. 80 % der echten Besuche „gut“, besser 100 %. Im Labor muss JEDE Seite „gut“ sein
   (Ladezeit ≤ 2,5 s, Springen ≤ 0,1 – Google-Grenzen). Alles darunter = Handlungsbedarf.
3. Nur wenn es schlecht/knapp ist: Kandidaten ausprobieren. Erlaubt sind AUSSCHLIESSLICH Lade-Reihenfolge-Regeln
   (tools/tempo_vorrang.py): Hauptbild sofort/mit Vorrang laden, Daten früher anfordern – oder eine alte Regel
   wieder entfernen. Gleiche Bilder, gleiche Auflösung, gleiche Animationen: Qualität bleibt zu 100 % gleich.
4. Übernommen wird nur, was gemessen ≥ 10 % schneller ist, und danach in einer Gegenprobe über ALLE Seiten
   keine Seite > 5 % langsamer und kein Springen mehr macht. Sonst bleibt alles, wie es ist.
Aufruf: python3 tools/tempo_waechter.py <live-ohne-tempo> <feld.json|-> <bericht.json>
Schreibt tools/tempo_regeln.json nur bei Verbesserung und gibt „geaendert=1“ in $GITHUB_OUTPUT aus."""
import copy, datetime, json, os, shutil, sys

T = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, T)
from tempo_test import variante, messen  # noqa: E402

SEITEN = ['start', 'service', 'marken', 'lager', 'kontakt', 'isy', 'treffen', 'dreirad']
NAME = {'start': 'Start', 'service': 'Service', 'marken': 'Marken', 'lager': 'Auf Lager', 'kontakt': 'Kontakt', 'isy': 'i:SY', 'treffen': 'i:SY-Treffen', 'dreirad': 'E-Dreiräder'}
ZIEL_LCP, ZIEL_CLS, ZIEL_ANTEIL = 2500, 0.1, 0.80
N = int(os.environ.get('TEMPO_N', '3'))


def mess(basis, regeln, seiten):
    d = variante(basis, regeln)
    try:
        return messen(d, seiten, N)
    finally:
        shutil.rmtree(d, ignore_errors=True)


def gut(o):
    return o and o.get('t', 0) >= 30 and o['g'] / o['t']


def main():
    basis, feldf, bericht = sys.argv[1], sys.argv[2], sys.argv[3]
    regf = os.path.join(T, 'tempo_regeln.json')
    reg = json.load(open(regf, encoding='utf-8'))
    feld = {}
    if feldf != '-' and os.path.isfile(feldf):
        try:
            feld = json.loads(open(feldf).read().strip().splitlines()[-1])
        except Exception:
            feld = {'fehlt': 'unlesbar'}

    jetzt = mess(basis, reg, SEITEN)
    labor = {k: {'lcp': v['lcp'], 'cls': v['cls']} for k, v in jetzt.items() if v}
    gruende = []
    for k in ('lcp', 'cls'):
        q = gut(feld.get(k))
        if q is not False and q is not None and q < ZIEL_ANTEIL:
            gruende.append(('Ladezeit' if k == 'lcp' else 'Bildruhe') + f' bei echten Besuchern nur {round(q * 100)} % gut')
    for k, v in labor.items():
        if v['lcp'] > ZIEL_LCP:
            gruende.append(f'{NAME[k]} lädt im Handy-Test {v["lcp"] / 1000:.1f} s')
        if v['cls'] > ZIEL_CLS:
            gruende.append(f'{NAME[k]} springt beim Laden ({v["cls"]})')

    massnahme, neu = '', None
    if gruende:
        print('Handlungsbedarf:', '; '.join(gruende), flush=True)
        # Kandidaten je Seite: nur Lade-Reihenfolge, nie Qualität
        kand = []
        for p in SEITEN:
            akt = reg.get('seiten', {}).get(p, {})
            for opt in ({'eager': 1}, {'eager': 1, 'preload': 1}, {'eager': 1, 'preload': 2}, None):
                if opt == (akt or None):
                    continue
                r = copy.deepcopy(reg)
                if opt is None:
                    if not akt:
                        continue
                    r['seiten'].pop(p, None)
                else:
                    r.setdefault('seiten', {})[p] = opt
                kand.append((p, r, f'{NAME[p]}: ' + ('Regel entfernt' if opt is None else 'Hauptbild ' + ('mit Vorab-Anforderung ' + ('nach dem Hintergrund ' if opt.get('preload') == 2 else '') if opt.get('preload') else '') + 'sofort laden')))
        r = copy.deepcopy(reg); r['daten'] = not reg.get('daten')
        kand.append((None, r, 'Daten ' + ('früh anfordern' if r['daten'] else 'wieder normal anfordern')))
        best = copy.deepcopy(reg); tat = []
        for p, r, txt in kand:
            seiten = [p] if p else SEITEN
            if p and best.get('seiten', {}).get(p) != reg.get('seiten', {}).get(p):
                continue  # für diese Seite schon einen Gewinner
            m = mess(basis, r, seiten)
            ok = all(m.get(s) and jetzt.get(s) and (m[s]['lcp'] <= jetzt[s]['lcp'] * (0.90 if p else 1.05) or (p and m[s]['lcp'] <= ZIEL_LCP < jetzt[s]['lcp']))
                     and m[s]['cls'] <= jetzt[s]['cls'] + .01 for s in seiten)
            if not p:  # global: Summe muss ≥ 10 % besser sein
                ok = ok and sum(m[s]['lcp'] for s in seiten) <= .90 * sum(jetzt[s]['lcp'] for s in seiten)
            print(('✓ ' if ok else '✗ ') + txt, {s: (jetzt[s]['lcp'], m[s]['lcp']) for s in seiten if m.get(s) and jetzt.get(s)}, flush=True)
            if ok:
                if p:
                    best.setdefault('seiten', {})[p] = r['seiten'].get(p)
                    if best['seiten'][p] is None:
                        best['seiten'].pop(p)
                else:
                    best['daten'] = r['daten']
                tat.append(txt)
        if tat:
            # Gegenprobe: alles zusammen gegen den alten Stand auf allen Seiten
            a, b = mess(basis, reg, SEITEN), mess(basis, best, SEITEN)
            schlechter = [s for s in SEITEN if not (a.get(s) and b.get(s)) or b[s]['lcp'] > a[s]['lcp'] * 1.05 or b[s]['cls'] > a[s]['cls'] + .01]
            if not schlechter and sum(b[s]['lcp'] for s in SEITEN) < sum(a[s]['lcp'] for s in SEITEN):
                neu = best
                labor = {k: {'lcp': v['lcp'], 'cls': v['cls']} for k, v in b.items() if v}
                massnahme = 'Automatisch verbessert (nur Lade-Reihenfolge, Qualität unverändert): ' + '; '.join(tat) + '.'
            else:
                massnahme = 'Lösung gefunden, aber die Gegenprobe war nicht auf allen Seiten besser (' + ', '.join(NAME[s] for s in schlechter) + ') – nichts geändert.'
        else:
            massnahme = 'Keine Lade-Regel war messbar besser – nichts geändert. Mögliche Ursache steht dann in den Seiten selbst (Tiry/Claude prüfen).'

    rest = [f'{NAME[k]} {v["lcp"] / 1000:.1f} s / {v["cls"]}' for k, v in labor.items() if v['lcp'] > ZIEL_LCP or v['cls'] > ZIEL_CLS]
    feld_schwach = [k for k in ('lcp', 'cls') if gut(feld.get(k)) is not None and gut(feld.get(k)) is not False and gut(feld.get(k)) < ZIEL_ANTEIL]
    ziel = not rest and not feld_schwach
    if os.environ.get('GITHUB_OUTPUT'):
        open(os.environ['GITHUB_OUTPUT'], 'a').write(f'ziel={int(ziel)}\nlabor_ok={int(not rest)}\n')
    if neu is not None:
        json.dump(neu, open(regf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        open(regf, 'a').write('\n')
        if os.environ.get('GITHUB_OUTPUT'):
            open(os.environ['GITHUB_OUTPUT'], 'a').write('geaendert=1\n')
    urteil = ('Gut – alles im grünen Bereich.' if not gruende else ('Handlungsbedarf: ' + '; '.join(gruende) + '.'))
    if feld.get('fehlt'):
        urteil += ' (Echte Besucherwerte: ' + feld['fehlt'] + ' – Urteil nur nach Labortest.)'
    if not ziel:
        urteil += (' Noch nicht im Ziel: ' + ', '.join(rest) + '.' if rest else
                   ' Labor überall gut; echte Besucherwerte noch unter 80 % (Fenster der letzten Tage zieht nach).')
    out = {'ts': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'urteil': urteil,
           'massnahme': massnahme, 'ziel': ziel, 'ziel_text': 'mind. 80 % gut (Ladezeit ≤ 2,5 s, Springen ≤ 0,1)', 'labor': labor, 'feld': feld, 'regeln': neu if neu is not None else reg}
    json.dump(out, open(bericht, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
