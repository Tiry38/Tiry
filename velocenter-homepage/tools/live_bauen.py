#!/usr/bin/env python3
"""Baut aus dem Prototyp (index.html) die fertige Live-Fassung für www.velo-center.de.

Aufruf (im Ordner velocenter-homepage):  python3 tools/live_bauen.py [Zielordner]
Standard-Ziel: ../velocenter-homepage-live  (wird komplett neu geschrieben)

Der Prototyp bleibt unverändert. Die Live-Fassung:
- hat vollständigen HTML-Kopf (doctype, Sprache, Zeichensatz, viewport, Favicon, Vorschaubild),
- wird von Google gefunden (kein noindex mehr),
- hat keinen Prototyp-Knopf, keine Seite „Prototyp-Infos“ und keinen Admin-Zugang (#admin braucht claude.ai),
- enthält nur die Bilder, die die Seite wirklich benutzt,
- hat echte Unterseiten (SEITEN) mit eigenem Titel/Beschreibung/canonical für Google,
- bringt CNAME, robots.txt, sitemap.xml, 404.html und Weiterleitungen der restlichen alten Coco-Adressen mit.
"""
import json, os, re, shutil, subprocess, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

QUELLE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIEL = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(os.path.dirname(QUELLE), 'velocenter-homepage-live')
DOMAIN = 'www.velo-center.de'
BASIS = 'https://' + DOMAIN + '/'
# Vorschaubild + og:url für WhatsApp/Facebook: seit dem Domain-Umzug (28.11.2026) auf der eigenen Domain.
BILD_BASIS = BASIS

# alte Adressen der Coco-Seite -> echte neue Unterseiten (SEO-Check 29.11.2026: Ziel ohne #, damit Google die Weiterleitung
# als Umzug auf die richtige Seite wertet; alte Blog-Beiträge, die Google noch kennt, landen auf der Startseite statt 404)
ALT = {
    'velocenter': '', 'blog': '', 'legal/imprint': 'impressum/', 'legal/privacy': 'datenschutz/',
    'legal/accessibility': 'impressum/', 'im-laden': 'lager/',
}
for _b in ('unser-monatsangebot-fuer-juli-2026', 'isy-style-up-zum-halben-preis',
           'unser-wochenangebot-vom-02032026-07032026', 'unser-wochenangebot-vom-16032026-21032026',
           'unser-wochenangebot-vom-30032026-04042026', 'unser-wochenangebot-13042026-bis-18042026',
           'unser-wochenangebot-vom-20042026-25042026', 'unser-wochenangebot-vom-27042026-02052026',
           'unser-wochenangebot-vom-18052026-23052026', 'unser-wochenangebot-vom-08062026-13062026',
           'unser-wochenangebot-vom-15062026-20062026'):
    ALT['blog/' + _b] = ''


# Echte Unterseiten (eigene Adresse, Titel, Beschreibung für Google). Die alten Coco-Adressen bleiben so erhalten.
SEITEN = {
    'service': 'service', 'hersteller': 'marken', 'lager': 'lager', 'isy-experte': 'isy', 'isy-treffen': 'treffen',
    'e-dreiraeder': 'dreirad', 'kontakt': 'kontakt', 'impressum': 'impressum', 'datenschutz': 'datenschutz',
}
IN_SITEMAP = ('service', 'hersteller', 'lager', 'isy-experte', 'isy-treffen', 'e-dreiraeder', 'kontakt', 'impressum', 'datenschutz')


def seo_tabelle(s):
    m = re.search(r'const SEO=\{(.*?)\};', s, re.S)
    return {k: (t, d) for k, t, d in re.findall(r"(\w+):\['([^']*)','([^']*)'\]", m.group(1))}


def html_attr(t):
    return t.replace('&', '&amp;').replace('"', '&quot;')


def seite(s, pfad, view, seo):
    """Gleiche Seite, aber mit eigenem Kopf. Ein Skript ganz oben stellt die Adresse vor dem Laden auf die Startseite
    um (#bereich) und entfernt danach <base> wieder (sonst gehen die SVG-Symbole #i-… kaputt)."""
    t, d = seo.get(view, seo['start'])
    url = BASIS + (pfad + '/' if pfad else '')
    if pfad:
        s = ersetze(s, '<meta charset="utf-8">\n', '<meta charset="utf-8">\n<base href="../">\n<script>history.replaceState(null,"",location.pathname.replace(/[^\\/]+\\/(index\\.html)?$/,"")+location.search+(location.hash||"#' + view + '"));document.currentScript.previousElementSibling.remove()</script>\n')
        # Tiry 28.11.2026: der Bereich der Unterseite steht schon im HTML sichtbar (vorher kurz die Startseite, dann Sprung = Verspringen der ganzen Seite)
        if view != 'start':
            s = ersetze(s, '<section class="view" data-v="start">', '<section class="view" data-v="start" hidden>')
            s = ersetze(s, '<section class="view" data-v="' + view + '" hidden>', '<section class="view" data-v="' + view + '">')
    s = re.sub(r'<title>[^<]*</title>', '<title>' + t.replace('&', '&amp;') + '</title>', s, count=1)
    s = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + html_attr(d) + '">', s, count=1)
    s = re.sub(r'<meta property="og:title" content="[^"]*">', '<meta property="og:title" content="' + html_attr(t) + '">', s, count=1)
    s = re.sub(r'<meta property="og:description" content="[^"]*">', '<meta property="og:description" content="' + html_attr(d) + '">', s, count=1)
    s = ersetze(s, '<link rel="canonical" href="' + BASIS + '">', '<link rel="canonical" href="' + url + '">')
    s = ersetze(s, '<meta property="og:url" content="' + BILD_BASIS + '">', '<meta property="og:url" content="' + BILD_BASIS + (pfad + '/' if pfad else '') + '">')
    return s


def ersetze(s, alt, neu, anzahl=1):
    n = s.count(alt)
    if n != anzahl:
        sys.exit(f'Stelle nicht eindeutig ({n}x statt {anzahl}x): {alt[:80]}')
    return s.replace(alt, neu)


def block_raus(s, start, ende):
    """Entfernt von start (inkl.) bis zum ersten ende danach (inkl.)."""
    i = s.find(start)
    if i < 0:
        sys.exit('Nicht gefunden: ' + start[:80])
    j = s.find(ende, i)
    if j < 0:
        sys.exit('Ende nicht gefunden: ' + ende[:80])
    return s[:i] + s[j + len(ende):]


def section_raus(s, kopf):
    """Entfernt eine <section …> samt verschachtelter <section>-Blöcke."""
    i = s.find(kopf)
    if i < 0:
        sys.exit('Bereich nicht gefunden: ' + kopf)
    tiefe, k = 0, i
    for m in re.finditer(r'<section\b|</section>', s[i:]):
        tiefe += 1 if m.group(0) == '<section' else -1
        if tiefe == 0:
            k = i + m.end()
            break
    while k < len(s) and s[k] == '\n':
        k += 1
    return s[:i] + s[k:]


def firebase_config():
    """Öffentliche Web-Konfiguration aus der Firebase-Konsole (kein Geheimnis). Ohne Datei: kein Admin-Bereich."""
    q = os.path.join(QUELLE, 'live', 'firebase.json')
    if not os.path.isfile(q):
        return None
    d = json.load(open(q, encoding='utf-8'))
    if not d.get('projectId') or not d.get('apiKey'):
        return None
    return {k: d[k] for k in ('apiKey', 'authDomain', 'projectId', 'appId') if d.get(k)}


def html_bauen():
    s = open(os.path.join(QUELLE, 'index.html'), encoding='utf-8').read()
    # Prototyp-Kopf
    s = ersetze(s, '<meta name="claude:viewport-fit-sides" content="cover">\n', '')
    s = ersetze(s, '<!-- Prototyp: noindex vor dem Livegang entfernen -->\n<meta name="robots" content="noindex">\n',
                '<meta name="robots" content="index,follow">\n')
    s = ersetze(s, '<title>', '<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n'
                '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
                '<meta name="theme-color" content="#C8102E">\n'
                '<link rel="icon" href="favicon.png" type="image/png">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
                f'<meta property="og:image" content="{BILD_BASIS}og-bild.jpg"><meta property="og:image:secure_url" content="{BILD_BASIS}og-bild.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Velocenter Hessert: E-Bike- und E-Dreirad-Spezialist mit eigener Werkstatt in Wörth am Rhein"><meta name="twitter:image" content="{BILD_BASIS}og-bild.jpg">\n'
                f'<meta property="og:url" content="{BILD_BASIS}"><meta name="twitter:card" content="summary_large_image">\n<title>')
    # Prototyp-Knopf, Footer-Link, Seite „Prototyp-Infos“
    s = block_raus(s, '<a class="proto" href="#warum">', '</a>\n')
    s = ersetze(s, '<a href="#warum">Prototyp-Infos</a>', '')
    s = section_raus(s, '<section class="view" data-v="warum"')
    s = ersetze(s, ",'datenschutz','warum'];", ",'datenschutz'];")
    # Admin: kein versteckter 5-Klick; Zugang nur über /admin mit Firebase-Anmeldung
    s = ersetze(s, "if(n>=5){n=0;admOpen()}", "if(n>=5){n=0}")
    fb = firebase_config()
    if fb:
        s = ersetze(s, 'const FBC=null;/*FBCFG*/', 'const FBC=' + json.dumps(fb, separators=(',', ':')) + ';')
    else:
        print('Hinweis: live/firebase.json fehlt – Live-Seite ohne Admin-Bereich.')
        s = ersetze(s, "function admHash(){if(location.hash==='#admin')admOpen()}", 'function admHash(){}')
    # Datenschutz (eRecht24 + Ergänzungen steht im Prototyp): Firebase-Absatz nur, wenn Firebase genutzt wird
    for mark in ('<!--FIREBASE-->', '<!--FB_KURZ-->', '<!--FB_STAND-->'):
        if mark not in s:
            sys.exit('Markierung ' + mark + ' in der Datenschutzerklärung fehlt')
    if firebase_config():
        s = s.replace('<!--FB_KURZ-->', ' und Google Firebase für aktuelle Angebote und Bewertungen')
        s = s.replace('<!--FB_STAND-->', ', Google Firebase, anonyme Besucherstatistik')
        # Kurzfassung passend zur anonymen Besucherstatistik (sonst Widerspruch „keine Analyse“)
        s = ersetze(s, 'Keine Cookies, keine Analyse- oder Werbe-Tools, kein Tracking.',
                    'Keine Cookies, keine Werbe-Tools, kein Tracking – nur eine anonyme Besucherzählung ohne Personenbezug.')
        s = ersetze(s, 'Eine Analyse Ihres Nutzerverhaltens findet nicht statt.',
                    'Eine Analyse Ihres persönlichen Nutzerverhaltens findet nicht statt; Besuche zählen wir nur anonym als Tagessummen (siehe „Anonyme Besucherstatistik“).')
        s = ersetze(s, 'Wir setzen keine Analyse- oder Tracking-Programme ein.',
                    'Wir setzen keine Tracking-Programme und keine Analyse-Dienste von Drittanbietern ein; unsere eigene anonyme Besucherstatistik ist unten beschrieben.')
        s = s.replace('<!--FIREBASE-->',
            '<h4>Google Firebase (Cloud Firestore)</h4>'
            '<p>Unsere aktuellen Angebote, Lagerräder und Bewertungen lädt die Seite aus Google Firebase (Cloud Firestore). '
            'Anbieter ist die Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Die Datenbank liegt in Frankfurt am Main (Region europe-west3).</p>'
            '<p>Beim Laden wird Ihre IP-Adresse an Google übermittelt, technisch notwendig für die Auslieferung der Daten. '
            'Es werden dabei keine Cookies gesetzt, keine Daten von Ihnen gespeichert und keine Nutzerprofile gebildet. '
            'Eine Übermittlung in die USA kann nicht ausgeschlossen werden; Google ist nach dem EU-US Data Privacy Framework zertifiziert '
            '(<a href="https://www.dataprivacyframework.gov/participant/5780" target="_blank" rel="noopener">dataprivacyframework.gov/participant/5780</a>).</p>'
            '<p>Der Anmeldebereich unter /admin ist nur für unsere Mitarbeiter. Die Anmeldung prüft Firebase Authentication; '
            'gespeichert werden dabei nur die Zugangsdaten unserer Mitarbeiter, keine Daten von Besuchern.</p>'
            '<p>Die Verarbeitung erfolgt auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO. Wir haben ein berechtigtes Interesse daran, aktuelle Angebote '
            'schnell und zuverlässig anzuzeigen. Weitere Informationen: '
            '<a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener">firebase.google.com/support/privacy</a>.</p>'
            '<h4>Anonyme Besucherstatistik</h4>'
            '<p>Damit wir sehen, welche Bereiche unserer Seite genutzt werden, zählen wir Seitenaufrufe anonym: pro Tag nur Summen '
            '(z. B. Anzahl der Besuche, aufgerufene Bereiche, angeklickte Kontakt-Knöpfe, Herkunft als grobe Kategorie wie „Google“ oder „direkt“, '
            'Gerätetyp Handy/Tablet/PC, Uhrzeit als volle Stunde, aktive Verweildauer in Zeitstufen, Scrolltiefe in Viertelschritten, '
            'Einstiegs- und Ausstiegsbereich, Browser, Betriebssystem und Sprache als grobe Klasse, Ladezeit-Stufen „gut/mittel/langsam“, '
            'Anzahl technischer Skriptfehler sowie ein Kampagnen-Kürzel aus dem Link, z. B. „?utm_source=flyer“). Dafür setzen wir keine Cookies, speichern nichts auf Ihrem Gerät, '
            'speichern keine IP-Adresse und bilden keine Nutzerprofile; ein Rückschluss auf einzelne Personen ist nicht möglich. '
            'Die Summen liegen in Google Firebase (Frankfurt am Main, siehe oben). Wenn Ihr Browser „Do Not Track“ oder „Global Privacy Control“ sendet, '
            'zählen wir Ihren Besuch nicht. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO; unser berechtigtes Interesse ist die Verbesserung unseres Angebots.</p>')
    else:
        for mark in ('<!--FIREBASE-->', '<!--FB_KURZ-->', '<!--FB_STAND-->'):
            s = s.replace(mark, '')
    if 'Entwurf' in s[s.find('data-v="datenschutz"'):s.find('data-v="datenschutz"') + 20000]:
        print('Hinweis: im Datenschutz steht noch „Entwurf“.')
    for rest in ('Prototyp', 'noindex', 'claude:'):
        for m in re.finditer(rest, s):
            print('Hinweis: noch „%s“ bei …%s…' % (rest, s[max(0, m.start() - 60):m.start() + 40].replace('\n', ' ')))
    return s + '\n</html>\n'


def bilder(s):
    """Alle Dateien, die die Seite benutzt (fest im Text, aus dem Bestand und aus den Bild-Listen im Skript)."""
    n = set(re.findall(r'(?:img|fonts)/[A-Za-z0-9_./-]+\.(?:webp|svg|png|jpe?g|woff2)', s))
    m = re.search(r'const SHOWOK=new Set\((\[[^\]]*\])\)', s)
    n |= {'img/show/' + f for f in json.loads(m.group(1))}
    m = re.search(r'<script type="application/json" id="bestandData">(.*?)</script>', s, re.S)
    d = json.loads(m.group(1).replace('<\\/', '</'))
    for r in d['raeder']:
        for v in r.get('farben', []):
            if v.get('bild'):
                n.add(v['bild'])
    for id_ in re.findall(r"\['[^']*','([A-Za-z0-9_-]{11})'", s):
        n.add('img/treffen/yt-' + id_ + '.webp')
    for f in re.findall(r"\['[^']+','([a-z.]+\.(?:svg|webp))'(?:,'https?:[^']*')?\]", s):
        n.add('img/zub-' + f)
    # ganze Ordner, deren Namen das Skript zusammensetzt
    for ordner in ('img/treffen', 'img/dreirad'):
        for f in os.listdir(os.path.join(QUELLE, ordner)):
            n.add(ordner + '/' + f)
    return sorted(x for x in n if os.path.isfile(os.path.join(QUELLE, x)))


def weiterleitung(ziel, tiefe=1):
    """Weiterleitungsseite. ziel = neuer Pfad ('' = Startseite, 'impressum/') oder '#bereich' (nur Admin).
    Sofort-Weiterleitung + canonical aufs Ziel: Google wertet das wie einen dauerhaften Umzug (GitHub Pages kann kein 301)."""
    if ziel.startswith('#'):
        url, rel, robots = BASIS + ziel, '../' * tiefe + ziel, '<meta name="robots" content="noindex">'
    else:
        url, rel, robots = BASIS + ziel, '../' * tiefe + ziel, ''
    return ('<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Velocenter Hessert</title>'
            f'<link rel="canonical" href="{url}">{robots}'
            f'<meta http-equiv="refresh" content="0;url={rel}"></head>'
            f'<body><a href="{rel}">Weiter zu Velocenter Hessert</a></body></html>\n')


def plus_design():
    """Design „Plus“ (live seit 19.11.2026, Tiry) auf alle Seiten legen – Winter-Aktion bleibt im Sternen-Look.
    Bricht laut ab, wenn eine Ersetzung nicht mehr passt (dann geht nichts live)."""
    import subprocess
    try:
        import PIL  # noqa: F401
    except ImportError:  # GitHub-Läufe ohne Pillow
        subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--user', '--break-system-packages', 'pillow==12.3.0'], check=True)
    subprocess.run([sys.executable, os.path.join(QUELLE, 'entwurf-modern', 'plus_bauen.py'), '--live', ZIEL], check=True)


def main():
    s = html_bauen()
    import seo_plus  # Reichweite Google/Bing/KI (Tiry 01.12.2026)
    s = seo_plus.vorbereiten(s)
    if os.path.isdir(ZIEL):
        shutil.rmtree(ZIEL)
    os.makedirs(ZIEL)
    seo = seo_tabelle(s)
    open(os.path.join(ZIEL, 'index.html'), 'w', encoding='utf-8').write(seite(s, '', 'start', seo))
    for pfad, view in SEITEN.items():
        os.makedirs(os.path.join(ZIEL, pfad), exist_ok=True)
        open(os.path.join(ZIEL, pfad, 'index.html'), 'w', encoding='utf-8').write(seite(s, pfad, view, seo))
    dateien = bilder(s)
    for f in dateien:
        os.makedirs(os.path.dirname(os.path.join(ZIEL, f)), exist_ok=True)
        shutil.copy2(os.path.join(QUELLE, f), os.path.join(ZIEL, f))
    for f in ('favicon.png', 'apple-touch-icon.png', 'og-bild.jpg'):
        q = os.path.join(QUELLE, 'live', f)
        if os.path.isfile(q):
            shutil.copy2(q, os.path.join(ZIEL, f))
        else:
            print('Hinweis: live/' + f + ' fehlt')
    # Kurz-Links für Social Media (live/links/<name>/index.html -> /<name>/), z. B. /winter/ = WhatsApp-Terminanfrage (Tiry 20.11.2026)
    lk = os.path.join(QUELLE, 'live', 'links')
    if os.path.isdir(lk):
        for n in sorted(os.listdir(lk)):
            q = os.path.join(lk, n, 'index.html')
            if os.path.isfile(q):
                os.makedirs(os.path.join(ZIEL, n), exist_ok=True)
                shutil.copy2(q, os.path.join(ZIEL, n, 'index.html'))
    # Vorschau-Seiten für Tiry (live/vorschau/<name>/ -> /<name>/, nicht verlinkt, noindex). Müssen hier mitgebaut werden,
    # sonst löscht sie der nächste Lauf (Bilder-Agent/Livegang räumt das Web-Repo vor dem Kopieren leer – so passiert am 22.11.2026).
    vs = os.path.join(QUELLE, 'live', 'vorschau')
    if os.path.isdir(vs):
        for n in sorted(os.listdir(vs)):
            if os.path.isfile(os.path.join(vs, n, 'index.html')) and not os.path.exists(os.path.join(ZIEL, n)):
                shutil.copytree(os.path.join(vs, n), os.path.join(ZIEL, n))
    # Google-Bewertung: Abruf-Skript + GitHub-Lauf (google.json selbst schreibt nur der Lauf im Web-Repo)
    os.makedirs(os.path.join(ZIEL, '.github', 'workflows'), exist_ok=True)
    shutil.copy2(os.path.join(QUELLE, 'tools', 'google_bewertung.js'), os.path.join(ZIEL, '.github', 'google_bewertung.js'))
    shutil.copy2(os.path.join(QUELLE, 'tools', 'google-bewertung.yml'), os.path.join(ZIEL, '.github', 'workflows', 'google-bewertung.yml'))
    open(os.path.join(ZIEL, 'CNAME'), 'w').write(DOMAIN + '\n')
    open(os.path.join(ZIEL, '.nojekyll'), 'w').write('')
    open(os.path.join(ZIEL, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: {BASIS}sitemap.xml\n')
    heute = datetime.date.today().isoformat()
    open(os.path.join(ZIEL, 'sitemap.xml'), 'w').write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f'<url><loc>{BASIS}</loc><lastmod>{heute}</lastmod></url>\n'
        + ''.join(f'<url><loc>{BASIS}{p}/</loc><lastmod>{heute}</lastmod></url>\n' for p in IN_SITEMAP)
        + '</urlset>\n')
    for alt, neu in ALT.items():
        os.makedirs(os.path.join(ZIEL, alt), exist_ok=True)
        open(os.path.join(ZIEL, alt, 'index.html'), 'w', encoding='utf-8').write(weiterleitung(neu, alt.count('/') + 1))
    if firebase_config():
        os.makedirs(os.path.join(ZIEL, 'admin'), exist_ok=True)
        open(os.path.join(ZIEL, 'admin', 'index.html'), 'w', encoding='utf-8').write(weiterleitung('#admin'))
    # Google Search Console: Bestätigungsdatei (Tiry 29.11.2026) – muss dauerhaft bleiben, sonst verliert Tiry den Zugang
    open(os.path.join(ZIEL, 'googleaea9e45080c44bc9.html'), 'w', encoding='utf-8').write(
        'google-site-verification: googleaea9e45080c44bc9.html')
    open(os.path.join(ZIEL, '404.html'), 'w', encoding='utf-8').write(
        '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Velocenter Hessert</title><meta name="robots" content="noindex">'
        f'<meta http-equiv="refresh" content="0;url={BASIS}"></head><body><a href="{BASIS}">Weiter zu Velocenter Hessert</a></body></html>\n')
    plus_design()
    # Hintergrund „Herbstallee“ + Laub-Verwandlung + Handy-Kopf (live seit 22.11.2026, Tiry)
    subprocess.run([sys.executable, os.path.join(QUELLE, 'entwurf-modern', 'hintergrund12', 'live_hg12.py'), ZIEL], check=True)
    subprocess.run([sys.executable, os.path.join(QUELLE, 'entwurf-modern', 'laufband', 'live_band.py'), ZIEL], check=True)
    # Showroom-Verwandlung: Partikel je Rad/Logo vorgerechnet (Tiry 24.11.2026)
    subprocess.run([sys.executable, os.path.join(QUELLE, 'entwurf-modern', 'hintergrund12', 'partikel.py'), ZIEL], check=True)
    # Tempo im Seitenaufbau (Notdienst 04.12.2026): späte Stilblöcke in den Kopf, Schriften nach dem Hauptbild (E-Dreiräder)
    subprocess.run([sys.executable, os.path.join(QUELLE, 'tools', 'tempo_seite.py'), ZIEL], check=True)
    # Tempo-Vorrang (Tiry 30.11.2026): Hauptbild je Seite + Daten zuerst laden – nur Reihenfolge, gleiche Qualität
    subprocess.run([sys.executable, os.path.join(QUELLE, 'tools', 'tempo_vorrang.py'), ZIEL], check=True)
    print('Reichweite: llms.txt, Schema, IndexNow, Lager-Produkte:', seo_plus.dateien(ZIEL, s), 'Modelle')
    # CSS-Wache (Tiry 02.12.2026): offene Klammer = zerschossene PC-Ansicht → Bau bricht ab
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from live_wache import css_fehler
    kaputt = []
    for dp, _, fs in os.walk(ZIEL):
        for f in fs:
            if f.endswith('.html'):
                pf = os.path.join(dp, f)
                kaputt += [os.path.relpath(pf, ZIEL) + ': ' + x for x in css_fehler(open(pf, encoding='utf-8', errors='replace').read())]
    if kaputt:
        sys.exit('BAU GESTOPPT – CSS kaputt:\n  ' + '\n  '.join(kaputt[:20]))
    print('CSS-Klammern aller Seiten geprüft: ok')
    groesse = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(ZIEL) for f in fs)
    print(f'Live-Fassung: {ZIEL}  ·  {len(dateien)} Bilder/Schriften  ·  {groesse / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
