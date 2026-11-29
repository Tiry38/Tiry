#!/usr/bin/env python3
"""Wächter fürs Live-Stellen der Homepage (Tiry 29.11.2026: „alles, was löscht, prüft sich selbst“).

  vorher  <web-ordner>   – nach dem Kopieren, VOR dem Push: prüft den neuen Stand im Klon von velo-center-web.
                           Fehler -> Exit 1, nichts wird veröffentlicht.
  nachher <web-ordner>   – NACH dem Push: wartet, bis GitHub Pages den neuen Stand ausliefert, prüft die echte
                           Seite (alle Unterseiten, Domain, Weiterleitungen, Bilder, Browser-Rundgang).
                           Fehler -> automatischer Rückfall (git revert + push) und Exit 1 (roter Lauf = Mail an Tiry).
"""
import hashlib, os, re, subprocess, sys, time, urllib.request, urllib.error, json

DOMAIN = 'www.velo-center.de'
SEITEN = ['', 'service/', 'hersteller/', 'lager/', 'isy-experte/', 'isy-treffen/', 'e-dreiraeder/',
          'kontakt/', 'impressum/', 'datenschutz/']
PFLICHT = ['CNAME', 'README.md', 'google.json']
MERKMALE = ['<main', 'class="view', 'data-r="start"', 'data-r="lager"', '</html>']
FEHLER = []


def fehler(t):
    FEHLER.append(t)
    print('FEHLER:', t, flush=True)


def ok(t):
    print('ok:', t, flush=True)


def git(d, *a, check=True):
    return subprocess.run(['git', '-C', d, *a], check=check, capture_output=True, text=True).stdout


def seite_datei(d, s):
    return os.path.join(d, s, 'index.html')


def bild_refs(html):
    """Feste Bildpfade (ohne zusammengesetzte JS-Teile)."""
    refs = set()
    for m in re.finditer(r'''["'(,\s](img/[A-Za-z0-9._/-]+\.(?:webp|png|jpe?g|svg|gif|avif))''', html):
        refs.add(m.group(1))
    return refs


# ---------------------------------------------------------------- vorher
def vorher(d):
    for f in PFLICHT:
        if not os.path.isfile(os.path.join(d, f)):
            fehler(f'Pflichtdatei fehlt: {f}')
    try:
        c = open(os.path.join(d, 'CNAME')).read().strip()
        if c != DOMAIN:
            fehler(f'CNAME enthält „{c}“ statt {DOMAIN}')
        else:
            ok('CNAME = ' + DOMAIN)
    except OSError:
        pass
    alle = set()
    for s in SEITEN:
        p = seite_datei(d, s)
        if not os.path.isfile(p):
            fehler(f'Seite fehlt: /{s}')
            continue
        h = open(p, encoding='utf-8', errors='replace').read()
        if len(h) < 300_000:
            fehler(f'/{s} verdächtig klein ({len(h)} Bytes)')
        for m in MERKMALE:
            if m not in h:
                fehler(f'/{s}: Merkmal „{m}“ fehlt')
        alle |= bild_refs(h)
    fehlt = sorted(r for r in alle if not os.path.isfile(os.path.join(d, r)))
    if fehlt:
        fehler(f'{len(fehlt)} Bilder werden benutzt, fehlen aber: ' + ', '.join(fehlt[:10]))
    else:
        ok(f'{len(alle)} benutzte Bilder vorhanden')
    # Löschungen gegen den bisherigen Live-Stand
    st = git(d, 'diff', '--cached', '--name-status', '--no-renames')
    dele = [l.split('\t', 1)[1] for l in st.splitlines() if l.startswith('D\t')]
    vorher_n = len(git(d, 'ls-tree', '-r', '--name-only', 'HEAD').splitlines())
    print(f'Änderungen: {len(st.splitlines())} Dateien, davon gelöscht {len(dele)} (von {vorher_n})')
    schutz = [x for x in dele if x in PFLICHT or x.startswith('.claude/') or x.endswith('index.html')]
    if schutz:
        fehler('geschützte Dateien würden gelöscht: ' + ', '.join(schutz[:10]))
    if vorher_n and len(dele) > max(40, vorher_n * 0.10):
        fehler(f'zu viele Löschungen auf einmal ({len(dele)} von {vorher_n}) – bitte von Hand prüfen')
    if dele:
        print('gelöscht (Auszug):', ', '.join(dele[:15]))
    return not FEHLER


# ---------------------------------------------------------------- nachher
def hole(url, kopf=False, folgen=True):
    req = urllib.request.Request(url, method='HEAD' if kopf else 'GET', headers={'User-Agent': 'velo-center-wache', 'Cache-Control': 'no-cache'})
    opener = urllib.request.build_opener() if folgen else urllib.request.build_opener(KeinFolgen)
    try:
        r = opener.open(req, timeout=30)
        return r.status, (b'' if kopf else r.read()), r.headers
    except urllib.error.HTTPError as e:
        return e.code, b'', e.headers
    except Exception as e:  # Netzfehler
        return 0, str(e).encode(), {}


class KeinFolgen(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def md5(b):
    return hashlib.md5(b).hexdigest()


def live_pruefen(d, warten=900):
    soll = {s: md5(open(seite_datei(d, s), 'rb').read()) for s in SEITEN}
    # 1) warten, bis Pages den neuen Stand ausliefert
    t0 = time.time()
    while True:
        st, b, _ = hole(f'https://{DOMAIN}/?w={int(time.time())}')
        if st == 200 and md5(b) == soll['']:
            ok(f'neuer Stand nach {int(time.time()-t0)} s live')
            break
        if time.time() - t0 > warten:
            fehler(f'neuer Stand nach {warten} s nicht live (Status {st})')
            return False
        time.sleep(20)
    # 2) alle Unterseiten = genau die veröffentlichten Dateien
    for s in SEITEN:
        for v in range(6):
            st, b, _ = hole(f'https://{DOMAIN}/{s}?w={int(time.time())}')
            if st == 200 and md5(b) == soll[s]:
                break
            time.sleep(15)
        if st != 200:
            fehler(f'/{s} liefert {st}')
        elif md5(b) != soll[s]:
            fehler(f'/{s} liefert einen anderen Stand als veröffentlicht')
    ok('alle Unterseiten geprüft')
    # 3) Domain und Weiterleitungen
    st, b, _ = hole(f'https://{DOMAIN}/CNAME')
    if st != 200 or b.strip().decode(errors='replace') != DOMAIN:
        fehler(f'CNAME live nicht korrekt (Status {st})')
    for von in [f'http://{DOMAIN}/', 'http://velo-center.de/', 'https://tiry38.github.io/velo-center-web/']:
        st, _, h = hole(von, kopf=True, folgen=False)
        loc = (h.get('Location') or h.get('location') or '') if h else ''
        if st not in (301, 308) or not loc.startswith(f'https://{DOMAIN}/'):
            fehler(f'{von} leitet nicht auf https://{DOMAIN}/ um (Status {st}, Ziel „{loc}“)')
    ok('Domain und Weiterleitungen geprüft')
    # 4) Stichprobe Bilder
    refs = sorted(bild_refs(open(seite_datei(d, ''), encoding='utf-8').read()) | bild_refs(open(seite_datei(d, 'lager/'), encoding='utf-8').read()))
    probe = refs[:: max(1, len(refs) // 25)][:25]
    kaputt = [r for r in probe if hole(f'https://{DOMAIN}/{r}', kopf=True)[0] != 200]
    if kaputt:
        fehler(f'{len(kaputt)} von {len(probe)} Bildern nicht erreichbar: ' + ', '.join(kaputt[:5]))
    else:
        ok(f'{len(probe)} Bilder erreichbar')
    # 5) echter Browser-Rundgang
    rundgang()
    return not FEHLER


RUNDGANG_JS = r'''
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const out={err:[],r:{}};
 for(const vp of [{width:1366,height:768},{width:390,height:844}]){
  const p=await b.newPage({viewport:vp});p.on('pageerror',e=>out.err.push(vp.width+': '+e.message));
  await p.goto('https://www.velo-center.de/?w='+Date.now(),{waitUntil:'load',timeout:90000});await p.waitForTimeout(5000);
  const k=vp.width>900?'pc':'handy';
  out.r[k+'_start']=await p.evaluate(()=>{const s=document.querySelector('main>section.view:not([hidden])');const h=document.querySelector('h1');return {v:s&&s.dataset.v,hoehe:s?s.offsetHeight:0,h1:!!h&&h.getBoundingClientRect().height>0}});
  for(const v of ['service','lager','start']){await p.evaluate(v=>{location.hash=v},v);await p.waitForTimeout(4000);
   out.r[k+'_'+v]=await p.evaluate(()=>{const s=document.querySelector('main>section.view:not([hidden])');return {v:s&&s.dataset.v,hoehe:s?s.offsetHeight:0,karten:document.querySelectorAll('#lgGrid > *').length}})}
  await p.close()}
 console.log(JSON.stringify(out));await b.close()})().catch(e=>{console.log(JSON.stringify({fatal:String(e)}));process.exit(0)});
'''


def rundgang():
    try:
        r = subprocess.run(['node', '-e', RUNDGANG_JS], capture_output=True, text=True, timeout=300)
        o = json.loads((r.stdout.strip().splitlines() or ['{}'])[-1])
    except Exception as e:
        fehler(f'Browser-Rundgang nicht möglich: {e}')
        return
    if 'fatal' in o:
        fehler('Browser-Rundgang: ' + o['fatal'][:200])
        return
    for e in o.get('err', []):
        fehler('Skriptfehler auf der Seite: ' + e[:200])
    for k, x in o.get('r', {}).items():
        ziel = k.split('_', 1)[1]
        if x.get('v') != ziel or x.get('hoehe', 0) < 400:
            fehler(f'Rundgang {k}: Reiter nicht korrekt sichtbar ({x})')
        if ziel == 'lager' and x.get('karten', 0) < 5:
            fehler(f'Rundgang {k}: Auf Lager zeigt nur {x.get("karten")} Räder')
        if k.endswith('start') and 'h1' in x and not x['h1']:
            fehler(f'Rundgang {k}: Überschrift fehlt')
    ok('Browser-Rundgang PC + Handy: ' + ', '.join(f"{k}={v.get('v')}" for k, v in o.get('r', {}).items()))


def rueckfall(d):
    print('>>> Rückfall auf den vorherigen Stand', flush=True)
    sha = git(d, 'rev-parse', 'HEAD').strip()  # genau der eben veröffentlichte Stand
    msg = 'Wächter: automatischer Rückfall – neuer Stand hat die Live-Prüfung nicht bestanden\n\n' + '\n'.join('- ' + f for f in FEHLER[:20])
    for i in range(4):
        git(d, 'fetch', '-q', '--depth', '5', 'origin', 'main', check=False)
        git(d, 'reset', '-q', '--hard', 'FETCH_HEAD', check=False)
        if subprocess.run(['git', '-C', d, 'revert', '--no-edit', sha], capture_output=True).returncode != 0:
            git(d, 'revert', '--abort', check=False)
            print('Rückfall nicht möglich (Stand wurde inzwischen weiter geändert) – bitte von Hand prüfen.')
            return
        git(d, 'commit', '--amend', '-q', '-m', msg)
        if subprocess.run(['git', '-C', d, 'push', '-q', 'origin', 'HEAD:main']).returncode == 0:
            break
        time.sleep(5 * (i + 1))
    # CNAME, README.md, google.json bleiben beim Rückfall automatisch erhalten (revert ändert nur den Inhalt dieses einen Stands)
    alt = list(FEHLER)
    FEHLER.clear()
    if live_pruefen(d, warten=900):
        print('Rückfall live und geprüft – die Seite läuft wieder mit dem vorherigen Stand.')
    else:
        print('ACHTUNG: auch der Rückfall besteht die Prüfung nicht – bitte sofort von Hand prüfen.')
    FEHLER[:0] = alt


if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('vorher', 'nachher', 'pruefen'):
        print(__doc__)
        sys.exit(2)
    modus, d = sys.argv[1], sys.argv[2]
    if modus == 'vorher':
        sys.exit(0 if vorher(d) else 1)
    if modus == 'pruefen':  # nur prüfen, kein Rückfall (für Tests / Kontrolle von Hand)
        sys.exit(0 if live_pruefen(d, warten=60) else 1)
    if live_pruefen(d):
        print('Live-Prüfung bestanden.')
        sys.exit(0)
    rueckfall(d)
    sys.exit(1)
