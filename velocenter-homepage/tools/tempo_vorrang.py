#!/usr/bin/env python3
"""Tempo-Vorrang (Tiry 30.11.2026): reine Lade-REIHENFOLGE, keine Qualitätsänderung.
Läuft als letzter Schritt von live_bauen.py über die fertige Live-Fassung:
1. Je Seite das erste große Bild des sichtbaren Bereichs (= das, was Google als „Ladezeit“ misst):
   sofort laden statt „später“ (loading=lazy raus), höchste Priorität, Vorab-Anforderung ganz oben im <head>.
   Gleiche Datei, gleiche Auflösung – das Bild kommt nur früher.
2. Die öffentlichen Daten (Öffnungszeiten/Meldungen, Lager, Bewertungen, Texte) werden ganz oben parallel zur Seite
   angefordert statt erst nach dem Laden der ganzen Seite (fsGet nimmt die Antwort ab). Spart Wartezeit, ändert nichts am Aussehen.
Aufruf: python3 tools/tempo_vorrang.py <live-ordner>
"""
import hashlib, json, os, re, sys

ZIEL = sys.argv[1]
SEITEN = {'': 'start', 'service': 'service', 'hersteller': 'marken', 'lager': 'lager', 'isy-experte': 'isy', 'isy-treffen': 'treffen',
          'e-dreiraeder': 'dreirad', 'kontakt': 'kontakt', 'impressum': 'impressum', 'datenschutz': 'datenschutz'}
DATEN = ['site/einstellungen', 'pub/lager', 'bestand/aktuell', 'site/bewertungen', 'site/texte']
KOPF = '<meta charset="utf-8">\n'
# Was angewendet wird, steht in tempo_regeln.json (nur Gemessenes, das schneller war). Zum Testen per Umgebung überschreibbar.
REG = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tempo_regeln.json'), encoding='utf-8'))
if os.environ.get('TEMPO_REGELN'):
    REG = json.loads(os.environ['TEMPO_REGELN'])


def attr(tag, n):
    m = re.search(r'\s' + n + r'="([^"]*)"', tag)
    return m.group(1) if m else ''


def erstes_bild(s, view):
    i = s.find('<section class="view" data-v="' + view + '"')
    if i < 0:
        return None
    j = s.find('</section>', i)
    for m in re.finditer(r'<img\b[^>]*>', s[i:j]):
        t = m.group(0)
        src = attr(t, 'src')
        if not src or src.endswith('.svg') or ' hidden' in t or 'aria-hidden="true"' in t:
            continue
        w, h = attr(t, 'width'), attr(t, 'height')
        if w and h and int(w) * int(h) < 200 * 200:
            continue
        return i + m.start(), t
    return None


def fremde_bilder_spaeter(s, view):
    """Unterseiten (Tiry 02.12.2026): Bilder der unsichtbaren Startseite (Hauptbild 128 KB mit höchster Priorität)
    wurden auf JEDER Unterseite sofort mitgeladen und nahmen dem eigenen Hauptbild die Leitung weg.
    Sie laden jetzt erst, wenn die Startseite wirklich gezeigt wird (loading=lazy). Gleiche Datei, gleiches Aussehen."""
    if view == 'start':
        return s
    i = s.find('<section class="view" data-v="start"')
    if i < 0:
        return s
    j = s.find('</section>', i)
    teil = s[i:j]

    def fix(m):
        t = m.group(0)
        if 'loading=' in t or ' src="' not in t:
            return t
        t = t.replace(' fetchpriority="high"', '')
        return t.replace('<img', '<img loading="lazy"', 1)
    return s[:i] + re.sub(r'<img\b[^>]*>', fix, teil) + s[j:]


JS_TYP = re.compile(r'\stype="(?!text/javascript|module)')


def skripte_auslagern(s):
    """Haupt-Skript auslagern (Tiry 02.12.2026, „mindestens 80 % gut“): ~150 KB gepackter Programmcode standen in JEDER Seite
    und nahmen dem Hauptbild die Leitung weg (Startbild erst nach 2,7 s da). Jetzt eigene Dateien js/<name>-<prüfsumme>.js mit
    defer: gleiche Reihenfolge, laufen nach dem Aufbau der Seite (direkt vor „DOMContentLoaded“, wie bisher am Ende der Seite),
    werden einmal geladen und auf allen Unterseiten aus dem Browser-Speicher genommen. Prüfsumme im Namen = nie veraltet.
    Getrennte Dateien statt einer: ein Fehler in einem Skript stoppt die anderen nicht (wie bei getrennten <script>-Blöcken)."""
    tags = [m for m in re.finditer(r'<script\b([^>]*)>(.*?)</script>', s, re.S)
            if 'src=' not in m.group(1) and not JS_TYP.search(m.group(1))]
    if not tags:
        return s, {}
    gross = max(tags, key=lambda m: len(m.group(2)))
    if len(gross.group(2)) < 50000:
        return s, {}
    lauf = [gross]
    for m in tags[tags.index(gross) + 1:]:
        if s[lauf[-1].end():m.start()].strip():
            break
        lauf.append(m)
    dateien, neu = {}, []
    for m in lauf:
        code = m.group(2)
        idm = re.search(r'\sid="([\w-]+)"', m.group(1))
        name = (idm.group(1) if idm else 'app') + '-' + hashlib.sha1(code.encode()).hexdigest()[:10] + '.js'
        dateien[name] = code
        neu.append('<script defer src="js/' + name + '"' + (' id="' + idm.group(1) + '"' if idm else '') + ' data-tempo></script>')
    a, e = lauf[0].start(), lauf[-1].end()
    return s[:a] + '\n'.join(neu) + s[e:], dateien


def main():
    fbm = re.search(r'const FBC=(\{.*?\});', open(os.path.join(ZIEL, 'index.html'), encoding='utf-8').read())
    fb = json.loads(fbm.group(1)) if fbm else None
    n = 0
    for pfad, view in SEITEN.items():
        f = os.path.join(ZIEL, pfad, 'index.html') if pfad else os.path.join(ZIEL, 'index.html')
        if not os.path.isfile(f):
            continue
        s = open(f, encoding='utf-8').read()
        vorher = s
        # Nur überspringen, wenn die Seiten-Regeln (Bild-Vorrang/Daten) schon drin sind. Die ausgelagerten Skripte tragen auch
        # data-tempo – vorher blieb deshalb jede Fassung OHNE Bild-Regeln, und Wächter/Gegenprobe maßen die Regeln nie (02.12.2026).
        if 'as="image" data-tempo' in s or '<script data-tempo>' in s:
            continue
        s = fremde_bilder_spaeter(s, view)
        if REG.get('js', True):
            s, dat = skripte_auslagern(s)
            for name, code in dat.items():
                os.makedirs(os.path.join(ZIEL, 'js'), exist_ok=True)
                with open(os.path.join(ZIEL, 'js', name), 'w', encoding='utf-8') as fo:
                    fo.write(code)
        kopf = ''
        r = REG.get('seiten', {}).get(view, {})
        b = erstes_bild(s, view) if (r.get('eager') or r.get('preload')) else None
        if b:
            pos, t = b
            neu = t
            if r.get('eager'):
                neu = re.sub(r'\sloading="lazy"', '', neu)
                if 'fetchpriority=' not in neu:
                    neu = neu.replace('<img', '<img fetchpriority="high"', 1)
            s = s[:pos] + neu + s[pos + len(t):]
            src, ss, sz = attr(t, 'src'), attr(t, 'srcset'), attr(t, 'sizes')
            if r.get('preload'):
                pl = '<link rel="preload" as="image" data-tempo href="' + src + '"' + (' imagesrcset="' + ss + '" imagesizes="' + sz + '"' if ss else '') + ' fetchpriority="high">\n'
                # preload 2 = erst NACH den Vorab-Anforderungen des Hintergrund-Standbilds (direkt vor dem Favicon).
                # Startseite (Tiry 30.11.2026): ganz oben nimmt es dem Standbild die Leitung weg → LCP 3,3 → 4,5 s;
                # nach dem Standbild 3,3 → 2,7 s (Handy, Slow-4G, CPU 4×, je 6 Messungen).
                # Immer HINTER <meta name="viewport"> (Tiry 02.12.2026): davor rechnet der Browser mit 980 px Breite und holt
                # über imagesrcset die größte Datei (Dreirad: 248 KB vorab + 188 KB fürs Bild = doppelt, LCP 5,3 s).
                vp = re.search(r'<meta name="viewport"[^>]*>\n?', s)
                if r.get('preload') == 2 and s.count('<link rel="icon"') == 1:
                    s = s.replace('<link rel="icon"', pl + '<link rel="icon"', 1)
                elif vp:
                    s = s[:vp.end()] + pl + s[vp.end():]
                else:
                    kopf += pl
            n += 1
        if REG.get('daten') and fb and fb.get('projectId') and fb.get('apiKey'):
            base = 'https://firestore.googleapis.com/v1/projects/' + fb['projectId'] + '/databases/(default)/documents/'
            kopf += ('<script data-tempo>(function(){var B=' + json.dumps(base) + ',K="?key="+' + json.dumps(fb['apiKey']) + ',P=window.__fsP={};'
                     'if(/[?&]admin\\b|#admin/.test(location.href))return;' + json.dumps(DATEN) + '.forEach(function(p,i){try{'
                     'P[p]=fetch(B+p+K,{cache:"no-store",priority:i?"low":"high"}).catch(function(){return null})}catch(e){}})})()</script>\n')
        if kopf:
            # Unterseiten: erst nach <base href="../"> + dem Skript, das <base> wieder entfernt – sonst zeigen die Bild-Adressen ins Leere
            m = re.search(r'<base href="\.\./">\n<script>[^<]*</script>\n', s)
            if m:
                s = s[:m.end()] + kopf + s[m.end():]
            elif KOPF in s:
                s = s.replace(KOPF, KOPF + kopf, 1)
            else:
                sys.exit('Tempo-Vorrang: <meta charset> fehlt in ' + f)
        if s != vorher:
            open(f, 'w', encoding='utf-8').write(s)
    print(f'Tempo-Vorrang: {n} Seiten mit sofort geladenem Hauptbild, Daten früh angefordert')


if __name__ == '__main__':
    main()
