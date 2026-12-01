#!/usr/bin/env python3
"""Reichweite für Google, Bing und KI-Suchen (Tiry 01.12.2026: „bei KI und ALLEM gefunden werden“).

Wird von live_bauen.py aufgerufen:
- vorbereiten(s): echte Seiten-Links im Menü (/service/ statt #service, Klick bleibt in der Seite),
  erweiterte Firmendaten (Schema.org: @id, Einzugsgebiet, Inhaber, WebSite), Web-Manifest.
- dateien(ziel, s): llms.txt + llms-full.txt (KI-Suchen), favicon.ico, manifest.webmanifest,
  IndexNow-Schlüssel + GitHub-Lauf (meldet Bing/Yandex/Seznam/Naver jede Änderung sofort), Produkt-Liste für /lager/.
Alle Angaben stammen aus der Homepage selbst (Öffnungszeiten aus dem Schema, Bestand aus bestandData).
"""
import json, os, re, html

BASIS = 'https://www.velo-center.de/'
INDEXNOW_KEY = '6ea55a949eb25b0b0f28a6068a5d060b'  # öffentlich gewollt (liegt als Datei auf der Seite)
PFAD = {'start': '', 'service': 'service/', 'marken': 'hersteller/', 'lager': 'lager/', 'isy': 'isy-experte/',
        'treffen': 'isy-treffen/', 'dreirad': 'e-dreiraeder/', 'kontakt': 'kontakt/'}
ORTE = ['Wörth am Rhein', 'Maximiliansau', 'Schaidt', 'Büchelberg', 'Jockgrim', 'Hagenbach', 'Kandel', 'Rheinzabern',
        'Neuburg am Rhein', 'Berg (Pfalz)', 'Germersheim', 'Bad Bergzabern', 'Landau in der Pfalz', 'Karlsruhe', 'Lauterbourg', 'Südpfalz']


def _schema(s):
    m = re.search(r'<script type="application/ld\+json">(.*?)</script>', s, re.S)
    return m, json.loads(m.group(1))


def vorbereiten(s):
    # 1) Menü-Links: echte Adressen für Google, data-h hält den Bereich für den Klick-Abfang im Skript
    def link(m):
        v = m.group(1)
        return f'<a href="/{PFAD[v]}" data-h="#{v}" data-r="{v}"' if v in PFAD else m.group(0)
    s, n = re.subn(r'<a href="#(\w+)" data-r="\1"', link, s)
    assert n >= 14, n
    # 2) Firmendaten erweitern
    m, d = _schema(s)
    d['@id'] = BASIS + '#store'
    d.setdefault('alternateName', ['Velocenter', 'Velo-Center Hessert', 'VELOCENTER Hessert', 'Fahrrad Hessert'])
    d['description'] = ('Fahrradladen und E-Bike-Fachgeschäft mit eigener Werkstatt in Wörth am Rhein (Südpfalz, bei Karlsruhe): '
                        'E-Bikes, Fahrräder und E-Dreiräder, i:SY Experte, Bosch eBike Service, Inspektion und Reparatur, '
                        'Dienstrad-Leasing und 0 % Finanzierung. Familienbetrieb seit 1995.')
    d['priceRange'] = '€€'
    d['currenciesAccepted'] = 'EUR'
    d['areaServed'] = [{'@type': 'City', 'name': o} for o in ORTE]
    d['founder'] = {'@type': 'Person', 'name': 'Stefan Hessert'}
    d['contactPoint'] = [{'@type': 'ContactPoint', 'telephone': '+49 7271 78033', 'contactType': 'customer service', 'availableLanguage': 'German'},
                         {'@type': 'ContactPoint', 'telephone': '+49 163 5343133', 'contactType': 'WhatsApp', 'availableLanguage': 'German'}]
    d['knowsAbout'] = sorted(set(d.get('knowsAbout', []) + ['Fahrradwerkstatt', 'Fahrrad-Reparatur', 'E-Bike-Reparatur', 'E-Bike-Händler',
                                                             'Kompakt-E-Bikes', 'i:SY', 'Probefahrt', 'Fahrradversicherung']))
    d['hasOfferCatalog'] = {'@type': 'OfferCatalog', 'name': 'Werkstatt & Service', 'itemListElement': [
        {'@type': 'Offer', 'itemOffered': {'@type': 'Service', 'name': n, 'url': BASIS + 'service/'}} for n in
        ('E-Bike-Inspektion', 'Fahrrad-Inspektion', 'Reparatur', 'Bosch eBike Diagnose und Software-Update', 'Dienstrad-Leasing', 'Finanzierung', 'Probefahrt')]}
    web = {'@type': 'WebSite', '@id': BASIS + '#website', 'url': BASIS, 'name': 'Velocenter Hessert', 'inLanguage': 'de-DE',
           'publisher': {'@id': BASIS + '#store'}}
    d.pop('@context', None)
    g = {'@context': 'https://schema.org', '@graph': [d, web]}
    s = s[:m.start(1)] + json.dumps(g, ensure_ascii=False) + s[m.end(1):]
    # 3) Manifest (Startbildschirm, Suchmaschinen-Symbol)
    s = s.replace('<link rel="apple-touch-icon" href="apple-touch-icon.png">',
                  '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="manifest" href="/manifest.webmanifest">', 1)
    return s


def _zeiten(d):
    tg = {'Monday': 'Mo', 'Tuesday': 'Di', 'Wednesday': 'Mi', 'Thursday': 'Do', 'Friday': 'Fr', 'Saturday': 'Sa', 'Sunday': 'So'}
    out = {}
    for o in d.get('openingHoursSpecification', []):
        ds = o['dayOfWeek'] if isinstance(o['dayOfWeek'], list) else [o['dayOfWeek']]
        key = ', '.join(tg[x] for x in ds)
        out.setdefault(key, []).append(o['opens'] + '–' + o['closes'] + ' Uhr')
    return '; '.join(k + ' ' + ' und '.join(v) for k, v in out.items()) + '; Mi und So geschlossen'


def _bestand(s):
    return json.loads(re.search(r'id="bestandData">(.*?)</script>', s, re.S).group(1))


def _lager(s, ziel):
    """Räder, die jetzt im Laden stehen (eine Zeile je Modell, günstigster Preis)."""
    M = {}
    for r in _bestand(s).get('raeder', []):
        for v in (r.get('farben') or [r]):
            if v.get('status') == 'bestellt':
                continue
            k = (r['marke'], r['modell'])
            p = v.get('angebot') or v.get('preis')
            e = M.setdefault(k, {'marke': r['marke'], 'modell': r['modell'], 'typ': v.get('typ') or r.get('typ') or '', 'preis': None,
                                 'uvp': None, 'gr': set(), 'rahmen': set(), 'bild': '', 'motor': v.get('motor', ''), 'akku': v.get('akku', '')})
            if p and (e['preis'] is None or p < e['preis']):
                e['preis'], e['uvp'] = p, (v.get('preis') if v.get('angebot') else None)
            if r.get('gr'): e['gr'].add(r['gr'])
            if r.get('rahmen'): e['rahmen'].add(re.sub(r'\bDiamant\b', 'Herren', r['rahmen']))
            b = v.get('bild') or ''
            if b and not e['bild'] and os.path.isfile(os.path.join(ziel, b)):
                e['bild'] = b
    return sorted(M.values(), key=lambda e: (e['marke'].lower(), e['modell'].lower()))


def _eur(p):
    return f'{p:,.0f} €'.replace(',', '.')


def dateien(ziel, s):
    m, g = _schema(vorbereiten(s)) if 'data-h=' not in s else _schema(s)
    d = g['@graph'][0] if '@graph' in g else g
    L = _lager(s, ziel)
    zeiten = _zeiten(d)
    kopf = f"""# Velocenter Hessert – Fahrradladen, E-Bike-Fachgeschäft und Fahrradwerkstatt in Wörth am Rhein

> Familienbetrieb seit 1995 in Wörth am Rhein (Rheinland-Pfalz, Südpfalz, direkt bei Karlsruhe). E-Bikes, Fahrräder und E-Dreiräder mit eigener Werkstatt, i:SY Experte, Bosch eBike Service, Dienstrad-Leasing und 0 % Finanzierung. Inhaber: Stefan Hessert.

- Adresse: Hartmannstraße 25, 76744 Wörth am Rhein, Deutschland
- Telefon: 07271 78033 (+49 7271 78033) · WhatsApp: 0163 5343133 · E-Mail: info@velo-center.de
- Öffnungszeiten: {zeiten}
- Website: {BASIS} · Instagram: https://www.instagram.com/velocenterhessert/ · Facebook: https://www.facebook.com/velocenterhessert
- Marken: {', '.join(b['name'] for b in d.get('brand', []))}
- Einzugsgebiet: {', '.join(ORTE)}
- Termin für Inspektion, Reparatur oder Probefahrt: online unter {BASIS}#termin oder per WhatsApp

## Seiten
- [Werkstatt, Inspektion & Dienstrad-Leasing]({BASIS}service/): Inspektion, Reparatur und Bosch-Diagnose für Fahrrad, E-Bike und E-Dreirad, Termin online anfragen, Dienstrad-Rechner
- [E-Bikes sofort verfügbar (Lager)]({BASIS}lager/): aktueller Bestand im Laden mit Preisen, Größen und Rahmenformen
- [Marken]({BASIS}hersteller/): KTM, i:SY, QiO, Velo de Ville, Victoria, Stevens, Gudereit, Van Raam
- [i:SY Experte]({BASIS}isy-experte/): i:SY-Kompakt-E-Bikes, Beratung, Probefahrt, Ersatzteile
- [i:SY-Treffen]({BASIS}isy-treffen/): i:SY-Treffen in Wörth am Rhein mit Weltrekord 2024
- [E-Dreiräder]({BASIS}e-dreiraeder/): E-Dreiräder für Erwachsene, Beratung und Probefahrt
- [Kontakt & Anfahrt]({BASIS}kontakt/)
- [Impressum]({BASIS}impressum/)
"""
    open(os.path.join(ziel, 'llms.txt'), 'w', encoding='utf-8').write(kopf + f'\n## Mehr\n- [Ausführliche Fassung mit aktuellem Lagerbestand]({BASIS}llms-full.txt)\n')
    st = _bestand(s).get('stand', '')
    zeilen = []
    for e in L:
        z = f"- {e['marke']} {e['modell']}"
        info = [x for x in (e['typ'], ' / '.join(sorted(e['rahmen'])), ', '.join(sorted(e['gr'])), e['motor'], e['akku']) if x]
        if info: z += ' (' + ' · '.join(info) + ')'
        if e['preis']: z += ': ' + ('ab ' if False else '') + _eur(e['preis']) + (f' statt UVP {_eur(e["uvp"])}' if e['uvp'] else '')
        zeilen.append(z)
    voll = kopf + f"""
## Häufige Fragen
- Wo finde ich einen Fahrradladen oder eine Fahrradwerkstatt in Wörth am Rhein? Velocenter Hessert, Hartmannstraße 25, 76744 Wörth am Rhein, Telefon 07271 78033.
- Repariert Velocenter Hessert auch E-Bikes? Ja, eigene Werkstatt für Fahrräder, E-Bikes und E-Dreiräder inklusive Bosch-Diagnose. Termin online oder per WhatsApp anfragen.
- Kann ich ein E-Bike leasen? Ja, Dienstrad-Leasing über fast alle Anbieter sowie 0 % Finanzierung.
- Kann ich Probe fahren? Ja, Probefahrt online oder per WhatsApp anfragen.
- Wann ist geöffnet? {zeiten}.

## E-Bikes und Fahrräder aktuell im Laden (Stand {st}, Preise inkl. MwSt., Zwischenverkauf vorbehalten)
""" + '\n'.join(zeilen) + '\n'
    open(os.path.join(ziel, 'llms-full.txt'), 'w', encoding='utf-8').write(voll)
    # Produktliste ins HTML von /lager/ (Google kann die Räder so direkt lesen)
    lp = os.path.join(ziel, 'lager', 'index.html')
    if os.path.isfile(lp):
        items = []
        for i, e in enumerate([e for e in L if e['preis']], 1):
            pr = {'@type': 'Product', 'name': f"{e['marke']} {e['modell']}", 'brand': {'@type': 'Brand', 'name': e['marke']},
                  'category': e['typ'] or 'Fahrrad',
                  'offers': {'@type': 'Offer', 'price': e['preis'], 'priceCurrency': 'EUR', 'availability': 'https://schema.org/InStock',
                             'itemCondition': 'https://schema.org/NewCondition', 'url': BASIS + 'lager/', 'seller': {'@id': BASIS + '#store'}}}
            if e['bild']: pr['image'] = BASIS + e['bild']
            items.append({'@type': 'ListItem', 'position': i, 'item': pr})
        ld = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': 'E-Bikes sofort verfügbar in Wörth am Rhein', 'numberOfItems': len(items), 'itemListElement': items}
        h = open(lp, encoding='utf-8').read()
        tag = '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace('</', '<\\/') + '</script>\n'
        k = re.search(r'<link rel="canonical"[^>]*>\n?', h)
        assert k, 'kein canonical in lager/'
        h = h[:k.end()] + tag + h[k.end():]
        open(lp, 'w', encoding='utf-8').write(h)
    # Brotkrumen (Google zeigt „velo-center.de › Service“ statt nackter Adresse) + Hinweis auf llms.txt
    NAME = {'service': 'Service & Werkstatt', 'marken': 'Marken', 'lager': 'E-Bikes auf Lager', 'isy': 'i:SY Experte',
            'treffen': 'i:SY-Treffen', 'dreirad': 'E-Dreiräder', 'kontakt': 'Kontakt & Anfahrt'}
    for v, pf in PFAD.items():
        fp = os.path.join(ziel, pf, 'index.html')
        if not os.path.isfile(fp):
            continue
        h = open(fp, encoding='utf-8').read()
        k = re.search(r'<link rel="canonical"[^>]*>\n?', h)
        if not k:
            continue
        tag = '<link rel="alternate" type="text/markdown" href="/llms.txt" title="Velocenter Hessert für KI-Assistenten">\n'
        if pf:
            bc = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'Velocenter Hessert', 'item': BASIS},
                {'@type': 'ListItem', 'position': 2, 'name': NAME[v], 'item': BASIS + pf}]}
            tag += '<script type="application/ld+json">' + json.dumps(bc, ensure_ascii=False) + '</script>\n'
        h = h[:k.end()] + tag + h[k.end():]
        open(fp, 'w', encoding='utf-8').write(h)
    # Bilder-Sitemap: Räder aus dem Lager in der Google-Bildersuche
    sm = os.path.join(ziel, 'sitemap.xml')
    if os.path.isfile(sm):
        x = open(sm, encoding='utf-8').read()
        if 'xmlns:image' not in x:
            x = x.replace('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
                          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">', 1)
            bilder = ''.join(f'<image:image><image:loc>{html.escape(BASIS + b)}</image:loc></image:image>'
                             for b in dict.fromkeys(e['bild'] for e in L if e['bild']))
            x = x.replace(f'<loc>{BASIS}lager/</loc>', f'<loc>{BASIS}lager/</loc>' + bilder, 1)
            x = x.replace(f'<loc>{BASIS}</loc>', f'<loc>{BASIS}</loc><image:image><image:loc>{BASIS}og-bild.jpg</image:loc></image:image>', 1)
            open(sm, 'w', encoding='utf-8').write(x)
    # Web-Manifest + favicon.ico
    json.dump({'name': 'Velocenter Hessert', 'short_name': 'Velocenter', 'start_url': '/', 'display': 'browser', 'lang': 'de',
               'background_color': '#F4F1EC', 'theme_color': '#C8102E',
               'icons': [{'src': '/favicon.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': '/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]},
              open(os.path.join(ziel, 'manifest.webmanifest'), 'w', encoding='utf-8'), ensure_ascii=False)
    try:
        from PIL import Image
        Image.open(os.path.join(ziel, 'favicon.png')).convert('RGBA').save(os.path.join(ziel, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
    except Exception as x:
        print('Hinweis: favicon.ico nicht erzeugt:', x)
    # IndexNow: Schlüsseldatei + Lauf, der nach jedem Push alle Seiten an Bing & Co. meldet
    open(os.path.join(ziel, INDEXNOW_KEY + '.txt'), 'w').write(INDEXNOW_KEY)
    urls = [BASIS] + [BASIS + p for p in ('service/', 'lager/', 'hersteller/', 'isy-experte/', 'isy-treffen/', 'e-dreiraeder/', 'kontakt/', 'llms.txt', 'llms-full.txt')]
    body = json.dumps({'host': 'www.velo-center.de', 'key': INDEXNOW_KEY, 'keyLocation': BASIS + INDEXNOW_KEY + '.txt', 'urlList': urls})
    os.makedirs(os.path.join(ziel, '.github', 'workflows'), exist_ok=True)
    open(os.path.join(ziel, '.github', 'workflows', 'indexnow.yml'), 'w').write(f"""name: IndexNow (Bing & Co. sofort informieren)
on:
  push:
    branches: [main]
    paths-ignore: ['google.json', 'tempo.json']
  workflow_dispatch:
jobs:
  melden:
    runs-on: ubuntu-latest
    steps:
      - name: Auf GitHub Pages warten
        run: sleep 90
      - name: Seiten melden
        run: |
          curl -sS -o /dev/null -w "IndexNow: %{{http_code}}\\n" -X POST https://api.indexnow.org/indexnow \\
            -H 'Content-Type: application/json; charset=utf-8' \\
            -d '{body}'
""")
    return len(L)
