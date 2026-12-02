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


# ---------------------------------------------------------------- CSS-Bau (Tiry 02.12.2026: „sowas darf NIE wieder passieren“)
def css_fehler(html):
    """Prüft jeden <style>-Block und jedes style-Attribut-freie CSS auf offene/überzählige Klammern.
    Eine fehlende } in einer @media-Regel schluckt sonst alles CSS dahinter (01.12.2026: PC-Ansicht zerschossen)."""
    out = []
    for i, m in enumerate(re.finditer(r'<style[^>]*>(.*?)</style>', html, re.S)):
        c = re.sub(r'/\*.*?\*/', '', m.group(1), flags=re.S)
        c = re.sub(r'"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'', '""', c)
        tiefe, minimum = 0, 0
        for ch in c:
            if ch == '{': tiefe += 1
            elif ch == '}':
                tiefe -= 1; minimum = min(minimum, tiefe)
        if tiefe or minimum < 0:
            zeile = html[:m.start()].count('\n') + 1
            out.append(f'<style> ab Zeile {zeile}: Klammern stimmen nicht ({"+" if tiefe > 0 else ""}{tiefe})')
        # verschachtelte gleiche @media-Regel = fast immer vergessene Klammer
        for n in re.finditer(r'@media([^{]+)\{[^{}]*(?:\{[^{}]*\}[^{}]*)*@media\1\{', c):
            out.append(f'<style> ab Zeile {html[:m.start()].count(chr(10)) + 1}: @media{n.group(1).strip()} doppelt ineinander – fehlende Klammer?')
    return out


LAYOUT_JS = r"""
const {chromium}=require('playwright');const fs=require('fs');const {execFileSync}=require('child_process');
const [dir,port]=process.argv.slice(1);const SEITEN=['','service/','lager/'];
const VP=[['pc',{width:1440,height:900}],['tablet',{width:1024,height:768}],['handy',{width:390,height:844}]];
const MESS=()=>{const L=[];const add=(e,k)=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);
  L.push({k,x:Math.round(r.left),y:Math.round(r.top+scrollY),w:Math.round(r.width),h:Math.round(r.height),s:cs.display==='none'||cs.visibility==='hidden'||r.width<1?0:1,bg:cs.backgroundColor})};
 document.querySelectorAll('header a,header img,header button,header nav,h1').forEach((e,i)=>add(e,'kopf'+i+':'+e.tagName+'.'+(e.className&&e.className.baseVal===undefined?e.className:'').split(' ')[0]));
 const v=document.querySelector('main>section.view:not([hidden])')||document.querySelector('main');
 if(v)[...v.querySelectorAll(':scope>*, :scope>*>*')].slice(0,60).forEach((e,i)=>add(e,'inhalt'+i+':'+e.tagName+'.'+String(e.className||'').split(' ')[0]));
 return {L,breit:document.documentElement.scrollWidth,vw:innerWidth}};
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const out={};
 for(const stand of ['alt','neu'])for(const [n,vp] of VP)for(const s of SEITEN){
  const p=await b.newPage({viewport:vp});
  if(stand==='alt')await p.route(u=>{const q=new URL(u);return q.port===port&&(q.pathname.endsWith('/')||q.pathname.endsWith('.html'))},r=>{
   let f=new URL(r.request().url()).pathname.replace(/^\//,'');if(!f||f.endsWith('/'))f+='index.html';
   try{r.fulfill({body:execFileSync('git',['-C',dir,'show','HEAD:'+f],{maxBuffer:2e8}),contentType:'text/html'})}catch(_){r.continue()}});
  await p.goto('http://127.0.0.1:'+port+'/'+s,{waitUntil:'load',timeout:90000});await p.waitForTimeout(2500);
  out[stand+'|'+n+'|'+s]=await p.evaluate(MESS);await p.close()}
 console.log(JSON.stringify(out));await b.close()})().catch(e=>{console.log(JSON.stringify({fatal:String(e)}));process.exit(0)});
"""


def layout_vergleich(d):
    """Vergleicht die Anordnung (PC, Tablet, Handy) des bisherigen Live-Stands (HEAD) mit dem neuen Stand.
    Bricht ab, wenn Kopf/Navi sich verformen oder sich die halbe Seite verschiebt (zerschossenes CSS).
    Gewollte große Design-Änderungen: WACHE_LAYOUT_OK=1 setzen."""
    if os.environ.get('WACHE_LAYOUT_OK') == '1':
        print('Layout-Vergleich übersprungen (WACHE_LAYOUT_OK=1, gewollte Design-Änderung)')
        return
    import socket
    sk = socket.socket(); sk.bind(('127.0.0.1', 0)); port = str(sk.getsockname()[1]); sk.close()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', port, '--bind', '127.0.0.1'], cwd=d,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1.5)
        r = subprocess.run(['node', '-e', LAYOUT_JS, os.path.abspath(d), port], capture_output=True, text=True, timeout=600)
        o = json.loads((r.stdout.strip().splitlines() or ['{}'])[-1])
    except Exception as e:
        fehler(f'Layout-Vergleich nicht möglich: {e}')
        return
    finally:
        srv.terminate()
    if 'fatal' in o:
        fehler('Layout-Vergleich: ' + o['fatal'][:200])
        return
    for key in sorted(k for k in o if k.startswith('neu|')):
        _, gr, s = key.split('|')
        neu_, alt_ = o[key], o.get('alt|' + gr + '|' + s)
        wo = f'{gr} /{s}'
        if neu_['breit'] > neu_['vw'] + 2:
            fehler(f'{wo}: Seite breiter als der Bildschirm ({neu_["breit"]} > {neu_["vw"]} px, seitliches Scrollen)')
        if not alt_:
            continue
        A = {x['k']: x for x in alt_['L']}
        kopf_bad, verschoben, gesamt = [], 0, 0
        for x in neu_['L']:
            a = A.get(x['k'])
            if not a:
                continue
            gesamt += 1
            weg = a['s'] != x['s'] or abs(a['w'] - x['w']) > 40 or abs(a['h'] - x['h']) > 40 or abs(a['x'] - x['x']) > 40
            if x['k'].startswith('kopf') and (weg or abs(a['y'] - x['y']) > 40):
                kopf_bad.append(f"{x['k'].split(':')[1]} {a['x']},{a['y']} {a['w']}×{a['h']} → {x['x']},{x['y']} {x['w']}×{x['h']}")
            elif weg:
                verschoben += 1
        if len(neu_['L']) < len(alt_['L']) * 0.7:
            fehler(f'{wo}: {len(alt_["L"])} → {len(neu_["L"])} sichtbare Bausteine – Seite fehlt teilweise')
        if kopf_bad:
            fehler(f'{wo}: Kopf/Navi/Überschrift verformt ({len(kopf_bad)}×): ' + '; '.join(kopf_bad[:4]))
        if gesamt and verschoben > max(6, gesamt * 0.30):
            fehler(f'{wo}: {verschoben} von {gesamt} Bausteinen verformt/verschoben – Gestaltung zerschossen?')
    if not any('Layout' in f or 'verformt' in f or 'breiter' in f or 'Bausteine' in f for f in FEHLER):
        ok('Layout-Vergleich alt ↔ neu (PC, Tablet, Handy · Start, Service, Lager): keine Verformung')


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
        for f in css_fehler(h):
            fehler(f'/{s}: CSS kaputt – {f}')
    if not FEHLER:
        ok('CSS aller Seiten vollständig (Klammern geprüft)')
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
    if not FEHLER:
        layout_vergleich(d)
    if FEHLER:
        print('>>> WÄCHTER STOPPT: nichts veröffentlichen. Claude: Fehler sofort in der Quelle beheben, neu bauen, erneut prüfen.')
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
    # 4b) CSS der echten Live-Seiten
    for s_ in SEITEN:
        st, b_, _ = hole(f'https://{DOMAIN}/{s_}?c={int(time.time())}')
        for f in css_fehler(b_.decode('utf-8', 'replace')):
            fehler(f'live /{s_}: CSS kaputt – {f}')
    ok('CSS der Live-Seiten geprüft')
    # 5) echter Browser-Rundgang
    rundgang()
    return not FEHLER


RUNDGANG_JS = r'''
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const out={err:[],r:{}};
 for(const vp of [{width:1366,height:768},{width:1024,height:768},{width:390,height:844}]){
  const p=await b.newPage({viewport:vp});p.on('pageerror',e=>out.err.push(vp.width+': '+e.message));
  await p.goto('https://www.velo-center.de/?w='+Date.now(),{waitUntil:'load',timeout:90000});await p.waitForTimeout(5000);
  const k=vp.width>1100?'pc':vp.width>900?'tablet':'handy';
  out.r[k+'_form']=await p.evaluate(()=>{const h=document.querySelector('header');const nav=[...document.querySelectorAll('header nav a')].filter(a=>a.getBoundingClientRect().width>0);
   const tops=nav.map(a=>Math.round(a.getBoundingClientRect().top));const hr=h?h.getBoundingClientRect():{height:0};
   return {v:'form',breit:document.documentElement.scrollWidth,vw:innerWidth,kopfH:Math.round(hr.height),navN:nav.length,navZeilen:new Set(tops.map(t=>Math.round(t/12))).size,navUnter:nav.filter(a=>a.getBoundingClientRect().bottom>hr.bottom+4).length}});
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
        if ziel == 'form':
            if x.get('breit', 0) > x.get('vw', 0) + 2:
                fehler(f'Live {k}: Seite breiter als der Bildschirm ({x})')
            if not k.startswith('handy') and x.get('navN', 0) >= 5 and (x.get('navZeilen', 9) > 1 or x.get('navUnter', 0) > 0):
                fehler(f'Live {k}: Navi verformt (mehrzeilig oder unter dem Kopf) {x}')
            continue
        if x.get('v') != ziel or x.get('hoehe', 0) < 400:
            fehler(f'Rundgang {k}: Reiter nicht korrekt sichtbar ({x})')
        if ziel == 'lager' and x.get('karten', 0) < 5:
            fehler(f'Rundgang {k}: Auf Lager zeigt nur {x.get("karten")} Räder')
        if k.endswith('start') and 'h1' in x and not x['h1']:
            fehler(f'Rundgang {k}: Überschrift fehlt')
    ok('Browser-Rundgang PC + Tablet + Handy (inkl. Navi/Breite): ' + ', '.join(f"{k}={v.get('v')}" for k, v in o.get('r', {}).items() if v.get('v') != 'form'))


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
