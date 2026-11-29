#!/usr/bin/env python3
"""
Renderer für die Mail-Bilder von Tiry's Mails (Vorlage „Nachtsee“) – realistisches Wasser, statisch, 4-fache Auflösung.

Physikalisch angelehnt (wie in Film/Spielen):
  • Wasseroberfläche aus einem Phillips-Seegangspektrum (FFT-Höhenfeld, Wind auf die Kamera zu → senkrechte Glitzerbahnen)
  • Lochkamera knapp über dem Wasser, Strahl ↔ Wasser-Schnitt, Normalen aus den Wellen-Steigungen
  • Spiegelung mit Fresnel (Wasser n = 1,33), entfernte Wellen über Mip-Stufen samt Steigungs-Varianz
    (verbreitert die Spiegelbahnen realistisch statt zu flimmern)
  • Lichtsäulen / Neonschrift als selbstleuchtende Körper in einer Ebene, HDR, Bloom, filmische Tonkurve (ACES)
  • 2×2-Überabtastung, Ausgabe als JPEG 4:4:4 (keine Farbunschärfe an dünnen Lichtlinien)
  • Ränder laufen fließend in die Mail-Fläche (#0b0e12) aus: Schimmer über breite Strecken, Lichter enger – keine Kanten

Aufruf:  python3 scripts/post-render.py   → web/public/post/nachtsee.jpg, web/public/post/kontakt.jpg
"""
import math
import sys
import numpy as np
from PIL import Image

GRUND = np.array([11, 14, 18], dtype=np.float32) / 255.0
SPEKTRUM = np.array([[95, 211, 138], [79, 195, 184], [246, 201, 69], [245, 154, 60], [236, 90, 63]], dtype=np.float32) / 255.0
rng = np.random.default_rng(38)


def srgb_zu_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_zu_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


SPEK_LIN = srgb_zu_linear(SPEKTRUM)

# ---------------------------------------------------------------- Wasser (FFT-Höhenfeld)
N, L = 512, 24.0          # Gitter, Kachelgröße in m
WIND = np.array([0.18, 1.0]); WIND /= np.linalg.norm(WIND)
V = 3.2                   # Windgeschwindigkeit m/s – ruhiger See, feine Kräuselung


def seegang():
    k1 = 2 * np.pi * np.fft.fftfreq(N, d=L / N)
    kx, kz = np.meshgrid(k1, k1, indexing='xy')
    k = np.sqrt(kx ** 2 + kz ** 2); k[0, 0] = 1e-6
    lw = V * V / 9.81
    kd = (kx * WIND[0] + kz * WIND[1]) / k
    ph = np.exp(-1 / (k * lw) ** 2) / k ** 4 * kd ** 6 * np.exp(-(k * 0.02) ** 2)   # kleine Wellen gedämpft
    ph[0, 0] = 0
    h0 = (rng.normal(size=(N, N)) + 1j * rng.normal(size=(N, N))) * np.sqrt(ph / 2)
    sx = np.real(np.fft.ifft2(1j * kx * h0))
    sz = np.real(np.fft.ifft2(1j * kz * h0))
    # auf ruhiges Seewasser skalieren (Steigungs-RMS)
    f = 0.055 / max(1e-9, float(np.sqrt(np.mean(sx ** 2 + sz ** 2))))
    return (sx * f).astype(np.float32), (sz * f).astype(np.float32)


def mipkette(sx, sz):
    """Mip-Stufen: mittlere Steigung + Varianz (LEAN-Mapping) – Fernwasser wird ruhig, Spiegelbahnen verbreitern sich."""
    stufen = []
    a, b, aa, bb = sx, sz, sx * sx, sz * sz
    while True:
        stufen.append((a, b, np.maximum(0, aa - a * a).astype(np.float32), np.maximum(0, bb - b * b).astype(np.float32)))
        if a.shape[0] <= 4:
            break
        r = lambda m: 0.25 * (m[0::2, 0::2] + m[1::2, 0::2] + m[0::2, 1::2] + m[1::2, 1::2])
        a, b, aa, bb = r(a), r(b), r(aa), r(bb)
    return stufen


def bilinear(m, u, v):
    n = m.shape[0]
    u = np.mod(u, n); v = np.mod(v, n)
    x0 = np.floor(u).astype(np.int32); y0 = np.floor(v).astype(np.int32)
    fx = u - x0; fy = v - y0
    x1 = (x0 + 1) % n; y1 = (y0 + 1) % n
    return (m[y0, x0] * (1 - fx) * (1 - fy) + m[y0, x1] * fx * (1 - fy) + m[y1, x0] * (1 - fx) * fy + m[y1, x1] * fx * fy)


# ---------------------------------------------------------------- Himmel
def himmel(dy, dx):
    """Nachthimmel nach Höhenwinkel: tiefes Blau-Schwarz, am Horizont ein kühler Dunst mit warmem Hauch."""
    e = np.clip(dy, -0.05, 1)
    top = np.array([0.0012, 0.0016, 0.0030], np.float32)
    hor = np.array([0.0060, 0.0072, 0.0105], np.float32)
    t = np.exp(-np.maximum(e, 0) * 9)[..., None]
    farbe = top * (1 - t) + hor * t
    dunst = np.exp(-np.abs(e) * 70)[..., None] * np.array([0.010, 0.0105, 0.0125], np.float32)
    return farbe + dunst


def sterne(w, h, horizont, dichte):
    s = np.zeros((h, w, 3), np.float32)
    n = int(w * h * dichte)
    xs = rng.integers(0, w, n); ys = rng.integers(0, int(horizont * 0.92), n)
    hell = rng.random(n) ** 6 * 0.9 + 0.02
    farbe = np.stack([0.9 + 0.1 * rng.random(n), 0.92 + 0.08 * rng.random(n), np.ones(n)], 1)
    s[ys, xs] = farbe * hell[:, None] * (1 - ys[:, None] / horizont) ** 0.7
    return s


# ---------------------------------------------------------------- Kamera + Szene
def render(W, H, horizont_rel, quelle, kam_h, fov_grad, D, ss=2, sternendichte=0.0, nebel=1.0):
    """quelle(X, Y, breite) → HDR-Licht (…,3) in der Ebene z = D. breite: zusätzliche Unschärfe (m) für Spiegelungen."""
    Ws, Hs = W * ss, H * ss
    f = Ws / (2 * math.tan(math.radians(fov_grad) / 2))
    cx, cy = Ws / 2, Hs * horizont_rel
    sx, sz = seegang(); mips = mipkette(sx, sz)
    zelle = L / N
    bild = np.zeros((Hs, Ws, 3), np.float32)
    xs = (np.arange(Ws, dtype=np.float32) - cx + 0.5) / f
    for y0 in range(0, Hs, 128):
        ys = (cy - (np.arange(y0, min(Hs, y0 + 128), dtype=np.float32) + 0.5)) / f
        DX, DY = np.meshgrid(xs, ys)
        DZ = np.ones_like(DX)
        nrm = np.sqrt(DX * DX + DY * DY + 1); DX /= nrm; DY /= nrm; DZ /= nrm
        farbe = himmel(DY, DX)
        # direkter Blick auf die Lichter (Ebene z = D)
        t = D / DZ
        X = DX * t; Y = kam_h + DY * t
        himmel_ok = DY > -kam_h / D * DZ  # oberhalb der Wasserlinie in der Ebene
        farbe += np.where(himmel_ok[..., None], quelle(X, Y, 0.0, 0.0), 0)
        # Wasser
        w = DY < -1e-4
        if np.any(w):
            dx, dy, dz = DX[w], DY[w], DZ[w]
            tw = kam_h / -dy
            px, pz = dx * tw, dz * tw
            fuss = tw / f / np.maximum(-dy, 0.004) * 0.9      # Fußabdruck des Pixels auf dem Wasser
            stufe = np.clip(np.log2(np.maximum(fuss / zelle, 1)), 0, len(mips) - 1)
            s0 = np.floor(stufe).astype(np.int32); fr = (stufe - s0).astype(np.float32)
            gx = np.zeros_like(dx); gz = np.zeros_like(dx); vx = np.zeros_like(dx); vz = np.zeros_like(dx)
            for lv in range(len(mips)):
                for nachbar, gewicht in ((lv, 1 - fr), (lv + 1, fr)):
                    sel = s0 == lv
                    if not np.any(sel) or nachbar >= len(mips):
                        continue
                    a, b, va, vb = mips[nachbar]; n = a.shape[0]
                    u = px[sel] / L * n; v = pz[sel] / L * n
                    g = gewicht[sel]
                    gx[sel] += bilinear(a, u, v) * g; gz[sel] += bilinear(b, u, v) * g
                    vx[sel] += bilinear(va, u, v) * g; vz[sel] += bilinear(vb, u, v) * g
            nx, ny, nz = -gx, np.ones_like(gx), -gz
            nn = np.sqrt(nx * nx + ny * ny + nz * nz); nx /= nn; ny /= nn; nz /= nn
            cosi = -(dx * nx + dy * ny + dz * nz)
            rx = dx + 2 * cosi * nx; ry = dy + 2 * cosi * ny; rz = dz + 2 * cosi * nz
            ry = np.maximum(ry, 0.0005)
            fres = 0.02 + 0.98 * (1 - np.clip(cosi, 0, 1)) ** 5
            spiegel = himmel(ry, rx)
            # Lichter im Spiegelbild: Ebene z = D vom Wasserpunkt aus; Unschärfe aus der Wellen-Varianz × Weg
            vor = pz < D
            t2 = np.where(vor, (D - pz) / np.maximum(rz, 1e-4), 0)
            X2 = px + rx * t2; Y2 = ry * t2
            # seitliche Wellen-Steigung verbreitert zur Seite, Steigung zur Kamera zieht das Spiegelbild in die Länge
            bx = 2 * np.sqrt(vx) * t2
            by = 2 * np.sqrt(vz) * t2
            licht = quelle(X2, Y2, bx, by) * vor[:, None]
            tief = np.array([0.0007, 0.0012, 0.0016], np.float32)
            farbe[w] = fres[:, None] * (spiegel + licht) + (1 - fres[:, None]) * tief
            # Strahlen, die erst hinter der Licht-Ebene aufs Wasser treffen, sehen die Lichter davor direkt
            hinten = pz > D
            if np.any(hinten):
                td = D / dz[hinten]
                farbe_w = farbe[w]
                farbe_w[hinten] += quelle(dx[hinten] * td, kam_h + dy[hinten] * td, 0.0, 0.0)
                farbe[w] = farbe_w
        # Dunst über dem Wasser, vom Licht angestrahlt
        bild[y0:y0 + len(ys)] = farbe
        print(f'\r  Zeilen {min(Hs, y0 + 128)}/{Hs}', end='', file=sys.stderr)
    print(file=sys.stderr)
    # Überabtastung → Zielgröße
    bild = bild.reshape(H, ss, W, ss, 3).mean(axis=(1, 3))
    if sternendichte:
        bild += sterne(W, H, int(H * horizont_rel), sternendichte) * 0.06
    return bild


def gauss_fft(img, sigma):
    h, w = img.shape[:2]
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    k = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2)).astype(np.float32)
    return np.stack([np.real(np.fft.ifft2(np.fft.fft2(img[..., c]) * k)) for c in range(3)], -1).astype(np.float32)


def bloom(bild, staerke=1.0):
    """Leuchten: helle Anteile weich in die Umgebung streuen (mehrere Radien, wie eine gute Kameraoptik)."""
    h, w = bild.shape[:2]
    hell = np.maximum(bild - 0.02, 0)
    klein = np.asarray(Image.fromarray(np.zeros((1, 1), np.uint8)))  # nur für Typen
    s = 4
    ds = hell[: h // s * s, : w // s * s].reshape(h // s, s, w // s, s, 3).mean(axis=(1, 3))
    summe = np.zeros_like(ds)
    for sigma, g in ((1.5, 0.22), (5, 0.12), (16, 0.06), (44, 0.03)):
        summe += gauss_fft(ds, sigma) * g * staerke
    gross = np.repeat(np.repeat(summe, s, 0), s, 1)
    out = bild.copy(); out[: gross.shape[0], : gross.shape[1]] += gross
    return out


def tonkurve(x, belichtung=1.0):
    x = x * belichtung
    return np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)


def weich(m, r):
    """Gauß-ähnliche Unschärfe (3 × Kastenfilter) mit gespiegelten Rändern – nichts „wickelt“ von rechts nach links."""
    for achse in (0, 1):
        for _ in range(3):
            p = np.concatenate([np.flip(m.take(range(r), axis=achse), achse), m,
                                np.flip(m.take(range(m.shape[achse] - r, m.shape[achse]), axis=achse), achse)], axis=achse)
            c = np.cumsum(p, axis=achse, dtype=np.float64)
            c = np.concatenate([np.zeros_like(c.take([0], axis=achse)), c], axis=achse)
            n = m.shape[achse]
            m = ((c.take(range(2 * r + 1, 2 * r + 1 + n), axis=achse) - c.take(range(0, n), axis=achse)) / (2 * r + 1)).astype(np.float32)
    return m


def raender(rgb, oben, unten, links, rechts, licht=None):
    """Fließende Übergänge in die Mail-Fläche (#0b0e12).
    Der schwache Schimmer (Dunst, Wasser) läuft über eine breite Strecke mit sehr weicher Kurve aus (smootherstep, flach
    an beiden Enden – kein Knick, keine Kante). Helle Lichter (Röhren, ihre Spiegelbahnen) dürfen näher an den Rand –
    sie bekommen die engere Maske `licht`; dazwischen wird nach Helligkeit stufenlos gemischt."""
    h, w = rgb.shape[:2]
    def s(v, b):
        if b <= 0: return np.ones_like(v)
        t = np.clip(v / b, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10)
    yy = np.arange(h, dtype=np.float32)[:, None]; xx = np.arange(w, dtype=np.float32)[None, :]
    maske = lambda o, u, l, r: s(yy, o * h) * s(h - 1 - yy, u * h) * s(xx, l * w) * s(w - 1 - xx, r * w)
    m = maske(oben, unten, links, rechts)
    d = rgb - GRUND
    if licht is not None:
        # „Nähe zu einem Licht“ räumlich weich (kein Pixel-für-Pixel-Schalter → keine Konturen im Lichthof).
        # Vereinzelter Wellen-Glitzer mittelt sich weg und läuft mit dem Schimmer aus.
        hell = np.clip((d.max(axis=2) - 0.06) / 0.30, 0, 1).astype(np.float32)
        hell = weich(hell, max(4, int(w * 0.018)))
        hell = np.clip(hell * 3.0, 0, 1); hell = hell * hell * (3 - 2 * hell)
        m = m + np.maximum(maske(*licht) - m, 0) * hell
    return GRUND + d * m[..., None]


def speichern(lin, pfad, belichtung, rand, licht=None):
    rgb = linear_zu_srgb(tonkurve(lin, belichtung))
    rgb = 1 - (1 - rgb) * (1 - GRUND)   # Schwarz des Bildes = Mail-Fläche (Aufhellen wie „Negativ multiplizieren“) – Lichter bleiben gleich
    rgb = raender(rgb, *rand, licht=licht)
    rgb = rgb + (rng.random(rgb.shape, dtype=np.float32) - 0.5) / 255.0   # feinste Körnung gegen Stufen im Dunkeln
    Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8)).save(pfad, 'JPEG', quality=90, subsampling=0, optimize=True, progressive=True)
    import os
    print(f'{pfad}: {os.path.getsize(pfad) // 1024} KB', file=sys.stderr)


# ---------------------------------------------------------------- Lichtquellen
def saeulen_quelle(D):
    """Fünf Neon-Röhren (wie das Programm-Logo): gleichmäßig hell, abgerundete Enden, Farbe statt weißem Glühen."""
    xs = (np.arange(5) - 2) * 7.5
    hoehe = np.array([46, 30, 40, 20, 34]) / 46 * 21.0
    def quelle(X, Y, breite, lang):
        out = np.zeros(X.shape + (3,), np.float32)
        for i in range(5):
            # Abstand zur Röhre (Strecke vom Wasser bis zur Spitze) → runde Enden; im Spiegelbild senkrecht gestreckt
            ueber = np.maximum(Y - hoehe[i], 0) + np.maximum(-Y, 0)
            d2 = (X - xs[i]) ** 2 + (ueber / (1 + lang * 1.2)) ** 2
            def schicht(sig, amp):
                se2 = sig * sig + breite * breite
                return amp * sig / np.sqrt(se2) * np.exp(-d2 / (2 * se2))
            kern = schicht(0.075, 5.0)      # feiner heller Kern
            rohr = schicht(0.21, 2.4)       # leuchtendes Glas in Farbe (etwas breiter)
            glas = schicht(0.55, 0.30)      # Schein direkt um die Röhre
            hof = schicht(1.8, 0.035)       # weiter, leiser Hof
            c = SPEK_LIN[i]
            out += (rohr + glas + hof)[..., None] * c + kern[..., None] * (0.78 * c + 0.22)
        return out
    return quelle


def gauss1(m, sigma):
    if sigma <= 0:
        return m
    h, w = m.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    return np.real(np.fft.ifft2(np.fft.fft2(m) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2)))).astype(np.float32)


def schrift_quelle(D, X0, hoehe_m, wort='KONTAKT'):
    """TIRY in Quicksand (runde Enden wie gebogenes Neonglas): Glyphen als Leuchtröhren in der Ebene z = D."""
    from PIL import ImageDraw, ImageFont, ImageFilter
    font = ImageFont.truetype('scripts/fonts/Quicksand.ttf', 900)
    font.set_variation_by_axes([300])
    rand = 260
    img = Image.new('L', (6400, 1400), 0); zeichne = ImageDraw.Draw(img)
    x = rand
    for ch in wort:
        zeichne.text((x, rand), ch, font=font, fill=255)
        x += font.getlength(ch) + 0.10 * 900
    links, oben, rechts, unten = img.getbbox()
    strich = 0
    m = np.asarray(img, np.float32) / 255
    # Strichstärke messen (mittlere waagerechte Breite im senkrechten Strich des I)
    zeile = m[(oben + unten) // 2]
    laeufe = np.diff(np.concatenate([[0], (zeile > 0.5).astype(np.int8), [0]]))
    starts, enden = np.where(laeufe == 1)[0], np.where(laeufe == -1)[0]
    strich = float(np.median(enden - starts))
    # Röhren schlanker als die Schrift: Glyphen gleichmäßig verdünnen (runde Enden bleiben rund)
    duenn = int(strich * 0.36) // 2 * 2 + 1
    img = img.filter(ImageFilter.MinFilter(duenn)).filter(ImageFilter.GaussianBlur(0.8))
    m = np.asarray(img, np.float32) / 255
    strich -= duenn - 1
    kern_img = img.filter(ImageFilter.MinFilter(int(strich * 0.55) // 2 * 2 + 1)).filter(ImageFilter.GaussianBlur(strich * 0.08))
    kernm = np.asarray(kern_img, np.float32) / 255
    pm = hoehe_m / (unten - oben)                       # Meter je Masken-Pixel
    stufen = [gauss1(m, sg) for sg in (0, 1.5, 3, 6, 12, 24, 48, 96)]
    glas_sig, hof_sig = 0.20 / pm, 0.9 / pm
    glas = gauss1(m, glas_sig) * (glas_sig * 2.5066 / strich)
    hof = gauss1(m, hof_sig) * (hof_sig * 2.5066 / strich)
    breite_wort = (rechts - links) * pm
    H_, W_ = m.shape

    def probe(tex, X, Y):
        c = links + (X - X0) / pm; r = unten - Y / pm
        ok = (c >= 0) & (c < W_ - 1) & (r >= 0) & (r < H_ - 1)
        c = np.clip(c, 0, W_ - 1.001); r = np.clip(r, 0, H_ - 1.001)
        c0 = c.astype(np.int32); r0 = r.astype(np.int32); fc = c - c0; fr = r - r0
        v = tex[r0, c0] * (1 - fc) * (1 - fr) + tex[r0, c0 + 1] * fc * (1 - fr) + tex[r0 + 1, c0] * (1 - fc) * fr + tex[r0 + 1, c0 + 1] * fc * fr
        return v * ok

    def quelle(X, Y, breite, lang):
        if np.ndim(breite) == 0 and breite == 0:
            rohr = probe(stufen[0], X, Y); kern = probe(kernm, X, Y)
        else:
            lv = np.clip(np.log2(1 + np.broadcast_to(breite, X.shape) / pm / 1.5), 0, len(stufen) - 1.001)
            l0 = np.floor(lv).astype(np.int32); fl = lv - l0
            rohr = np.zeros(X.shape, np.float32)
            for i in range(len(stufen) - 1):
                sel = l0 == i
                if np.any(sel):
                    rohr[sel] = probe(stufen[i], X[sel], Y[sel]) * (1 - fl[sel]) + probe(stufen[i + 1], X[sel], Y[sel]) * fl[sel]
            kern = rohr * 0.6
        u = np.clip((X - X0) / breite_wort, 0, 0.999) * 4
        i = np.floor(u).astype(np.int32); f = (u - i)[..., None]
        c = SPEK_LIN[i] * (1 - f) + SPEK_LIN[np.minimum(i + 1, 4)] * f
        g = probe(glas, X, Y) * 0.10 + probe(hof, X, Y) * 0.008
        return (rohr * 1.5 + g)[..., None] * c + (kern * 2.6)[..., None] * (0.78 * c + 0.22)
    return quelle


if __name__ == '__main__':
    import os
    os.makedirs('web/public/post', exist_ok=True)
    nur = sys.argv[1] if len(sys.argv) > 1 else 'alle'
    if nur in ('alle', 'see'):
        print('Nachtsee (2400 × 1200) …', file=sys.stderr)
        D = 140.0
        bild = render(2400, 1200, 0.58, saeulen_quelle(D), kam_h=1.6, fov_grad=46, D=D, sternendichte=0.0009)
        speichern(bloom(bild), 'web/public/post/nachtsee.jpg', 1.15, (0.30, 0.42, 0.36, 0.36), licht=(0.12, 0.36, 0.14, 0.14))
    if nur in ('alle', 'logo'):
        print('TIRY-Logo (2400 × 760) …', file=sys.stderr)
        D = 60.0
        W, H, ss = 2400, 600, 2   # wenig Himmel: KONTAKT steht nah am Gruß darüber
        f = W * ss / (2 * math.tan(math.radians(46) / 2))
        hoehe_px = 210 * ss
        hoehe_m = hoehe_px * D / f
        X0 = (128 * ss - W * ss / 2) / f * D
        bild = render(W, H, 0.58, schrift_quelle(D, X0, hoehe_m), kam_h=1.2, fov_grad=46, D=D)
        speichern(bloom(bild, 0.45), 'web/public/post/kontakt.jpg', 0.9, (0.34, 0.50, 0.22, 0.42), licht=(0.12, 0.42, 0.03, 0.24))
    if nur in ('alle', 'wasser'):
        # Leeres Nachtwasser für die Signatur – die Leuchtschrift (dein Name) setzt das Programm erst beim Schreiben ein,
        # damit persönliche Daten nie im öffentlichen Code landen. Horizont bei 66 % der Höhe.
        print('Signatur-Wasser (2400 × 760) …', file=sys.stderr)
        leer = lambda X, Y, b, l: np.zeros(X.shape + (3,), np.float32)
        bild = render(2400, 760, 0.66, leer, kam_h=1.2, fov_grad=46, D=60.0)
        speichern(bild, 'web/public/post/wasser.jpg', 0.9, (0.10, 0.16, 0.03, 0.03))
