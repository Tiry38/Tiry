#!/usr/bin/env python3
"""Tempo-Vergleich (Tiry 30.11.2026): misst eine Live-Fassung OHNE und MIT Tempo-Regeln unter Handy-Bedingungen (Slow-4G, Prozessor 4×).
Nur was messbar schneller ist, darf live. Benutzt tools/tempo_server.js (gzip wie GitHub) und tools/tempo_messen.js.
Aufruf: python3 tools/tempo_test.py <live-ordner-ohne-tempo> '<regeln-json>' [seiten=start,service,...] [wiederholungen=3]
Ausgabe: je Seite LCP/CLS vorher → nachher und JSON-Zeile „ERGEBNIS {...}“."""
import json, os, shutil, subprocess, sys, tempfile, time, socket

T = os.path.dirname(os.path.abspath(__file__))
PFAD = {'start': '', 'service': 'service/', 'marken': 'hersteller/', 'lager': 'lager/', 'isy': 'isy-experte/', 'treffen': 'isy-treffen/',
        'dreirad': 'e-dreiraeder/', 'kontakt': 'kontakt/'}


def frei():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def variante(basis, regeln):
    d = tempfile.mkdtemp(prefix='tempo-')
    for e in os.listdir(basis):
        q = os.path.join(basis, e)
        if os.path.isdir(q) and os.path.isfile(os.path.join(q, 'index.html')):
            os.makedirs(os.path.join(d, e))
            for x in os.listdir(q):
                (shutil.copy2 if x == 'index.html' else lambda a, b: os.symlink(a, b))(os.path.join(q, x), os.path.join(d, e, x))
        elif e == 'index.html':
            shutil.copy2(q, os.path.join(d, e))
        else:
            os.symlink(q, os.path.join(d, e))
    env = dict(os.environ, TEMPO_REGELN=json.dumps(regeln))
    subprocess.run([sys.executable, os.path.join(T, 'tempo_vorrang.py'), d], check=True, env=env, stdout=subprocess.DEVNULL)
    return d


def messen(ordner, seiten, n):
    port = frei()
    srv = subprocess.Popen(['node', os.path.join(T, 'tempo_server.js'), ordner, str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    out = {}
    try:
        for v in seiten:
            r = subprocess.run(['node', os.path.join(T, 'tempo_messen.js'), f'http://127.0.0.1:{port}/{PFAD[v]}', str(n), '--json'], capture_output=True, text=True, timeout=900)
            out[v] = json.loads(r.stdout.strip().splitlines()[-1]) if r.returncode == 0 else None
    finally:
        srv.kill()
    return out


def main():
    basis, regeln = sys.argv[1], json.loads(sys.argv[2])
    seiten = (sys.argv[3] if len(sys.argv) > 3 else 'start,service,marken,kontakt,isy,dreirad').split(',')
    n = int(sys.argv[4]) if len(sys.argv) > 4 else 3
    leer = variante(basis, {'daten': False, 'seiten': {}})
    neu = variante(basis, regeln)
    try:
        a, b = messen(leer, seiten, n), messen(neu, seiten, n)
    finally:
        shutil.rmtree(leer, ignore_errors=True); shutil.rmtree(neu, ignore_errors=True)
    erg = {}
    for v in seiten:
        x, y = a.get(v), b.get(v)
        if not x or not y:
            print(f'{v:9} Messung fehlgeschlagen'); continue
        erg[v] = {'vor': x['lcp'], 'nach': y['lcp'], 'cls_vor': x['cls'], 'cls_nach': y['cls']}
        d = (y['lcp'] - x['lcp']) / max(1, x['lcp']) * 100
        print(f"{v:9} LCP {x['lcp']:5} → {y['lcp']:5} ms ({d:+.0f} %) · CLS {x['cls']} → {y['cls']}")
    print('ERGEBNIS ' + json.dumps(erg))


if __name__ == '__main__':
    main()
