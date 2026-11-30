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
import json, os, re, sys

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
        if 'data-tempo' in s:
            continue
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
                if r.get('preload') == 2 and s.count('<link rel="icon"') == 1:
                    s = s.replace('<link rel="icon"', pl + '<link rel="icon"', 1)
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
