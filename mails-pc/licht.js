// „Lichtwerk“ – Übergänge im Nachtsee: Mails sind Licht auf dem Wasser.
//  • löschen    → die Mail zerfällt in Licht-Scheiben, die auseinandergleiten; Funken sinken ins Wasser und schlagen Wellen
//  • verschieben → die Mail zieht sich zu einem Lichtstrahl zusammen und fliegt als Komet in ihren Ordner; der Ordner federt
//  • Ordner weg → der Ordner bricht in Splitter, die mit Schwerkraft ins Wasser fallen
// Eine einzige Leinwand über allem, läuft nur während einer Animation. Ohne Bewegungswunsch (reduced motion): nichts davon.
const RUHIG = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPEKTRUM = ['#5fd38a', '#4fc3b8', '#f6c945', '#f59a3c', '#ec5a3f'];
let leinwand = null, x = null, dpr = 1;
const funken = [], wellen = [], kometen = [];
let laeuft = false, zuletzt = 0;
function bereit() {
    if (!leinwand) {
        leinwand = document.createElement('canvas');
        leinwand.className = 'lichtwerk';
        leinwand.setAttribute('aria-hidden', 'true');
        document.body.append(leinwand);
        const groesse = () => { dpr = Math.min(1.5, devicePixelRatio || 1); leinwand.width = innerWidth * dpr; leinwand.height = innerHeight * dpr; };
        addEventListener('resize', groesse);
        groesse();
        x = leinwand.getContext('2d');
    }
    return x;
}
function starte() {
    if (laeuft)
        return;
    laeuft = true;
    zuletzt = performance.now();
    requestAnimationFrame(bild);
}
function bild(t) {
    const c = bereit();
    const dt = Math.min(0.033, (t - zuletzt) / 1000);
    zuletzt = t;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, innerWidth, innerHeight);
    c.globalCompositeOperation = 'lighter';
    // Funken: fallen, flackern leicht, schlagen am „Wasser“ Wellen
    for (let i = funken.length - 1; i >= 0; i--) {
        const f = funken[i];
        f.vy += 900 * dt;
        f.vx *= 0.985;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.leben += dt;
        if (f.y >= f.boden) {
            if (Math.random() < 0.18)
                wellen.push({ x: f.x, y: f.boden, r: 2, max: 26 + Math.random() * 30, farbe: f.farbe, t: 0 });
            funken.splice(i, 1);
            continue;
        }
        if (f.leben > f.max) {
            funken.splice(i, 1);
            continue;
        }
        const a = Math.max(0, 1 - f.leben / f.max);
        c.globalAlpha = a;
        c.fillStyle = f.farbe;
        c.fillRect(f.x, f.y, f.groesse, f.groesse * (1 + Math.min(3, Math.abs(f.vy) / 300)));
    }
    // Wellen: flache Ellipsen wie auf dem Nachtsee
    for (let i = wellen.length - 1; i >= 0; i--) {
        const w = wellen[i];
        w.t += dt;
        w.r += (w.max - w.r) * Math.min(1, dt * 5);
        const a = Math.max(0, 1 - w.t / 0.9);
        if (a <= 0) {
            wellen.splice(i, 1);
            continue;
        }
        c.globalAlpha = a * 0.8;
        c.strokeStyle = w.farbe;
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(w.x, w.y, w.r, w.r * 0.22, 0, 0, Math.PI * 2);
        c.stroke();
    }
    // Kometen: Lichtkopf mit Schweif auf einer Bogenbahn
    for (let i = kometen.length - 1; i >= 0; i--) {
        const k = kometen[i];
        k.t += dt;
        const u = Math.min(1, k.t / k.dauer), e = 1 - Math.pow(1 - u, 3); // schnell los, sanft rein
        const px = (1 - e) ** 2 * k.p0[0] + 2 * (1 - e) * e * k.p1[0] + e * e * k.p2[0];
        const py = (1 - e) ** 2 * k.p0[1] + 2 * (1 - e) * e * k.p1[1] + e * e * k.p2[1];
        k.spur.push({ x: px, y: py });
        if (k.spur.length > 22)
            k.spur.shift();
        for (let j = 1; j < k.spur.length; j++) {
            const s = j / k.spur.length;
            c.globalAlpha = s * 0.9;
            c.strokeStyle = k.farbe;
            c.lineWidth = 1 + s * 5;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(k.spur[j - 1].x, k.spur[j - 1].y);
            c.lineTo(k.spur[j].x, k.spur[j].y);
            c.stroke();
        }
        c.globalAlpha = 1;
        c.fillStyle = '#f3efe8';
        c.beginPath();
        c.arc(px, py, 3.2, 0, Math.PI * 2);
        c.fill();
        if (u >= 1) {
            kometen.splice(i, 1);
            for (let n = 0; n < 3; n++)
                wellen.push({ x: px, y: py, r: 4 + n * 6, max: 40 + n * 22, farbe: k.farbe, t: -n * 0.08 });
            for (let n = 0; n < 18; n++) {
                const w = Math.random() * Math.PI * 2, v = 80 + Math.random() * 180;
                funken.push({ x: px, y: py, vx: Math.cos(w) * v, vy: Math.sin(w) * v - 120, leben: 0, max: 0.5 + Math.random() * 0.3, farbe: k.farbe, groesse: 1.6, boden: py + 40 });
            }
            k.fertig();
        }
    }
    c.globalAlpha = 1;
    if (funken.length || wellen.length || kometen.length)
        requestAnimationFrame(bild);
    else {
        laeuft = false;
        c.clearRect(0, 0, innerWidth, innerHeight);
    }
}
/** Kopie eines Elements fest über dem Bildschirm (für Animationen, während das Original schon weg ist). */
function geist(el, r, clip) {
    const g = el.cloneNode(true);
    g.removeAttribute('id');
    g.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    g.classList.add('licht-geist');
    Object.assign(g.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '60', pointerEvents: 'none', clipPath: clip ?? 'none' });
    document.body.append(g);
    return g;
}
/** Farbe der Mail-Sorte aus der Zeile (Strich links), sonst Champagner. */
export function farbeVon(el) {
    if (!el)
        return '#ecc98f';
    const k = getComputedStyle(el).getPropertyValue('--k').trim();
    if (k && !k.startsWith('var('))
        return k;
    const s = el.querySelector('.strich');
    if (s) {
        const b = getComputedStyle(s).backgroundColor;
        if (b && b !== 'rgba(0, 0, 0, 0)')
            return b;
    }
    return '#ecc98f';
}
/** Löschen: in Licht-Scheiben zerfallen, Funken sinken ins Wasser. */
export function zerfliessen(el, farbe = farbeVon(el)) {
    if (RUHIG || !el)
        return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height)
        return;
    const n = Math.max(5, Math.min(12, Math.round(r.height / 9)));
    for (let i = 0; i < n; i++) {
        const oben = (i / n) * 100, unten = 100 - ((i + 1) / n) * 100;
        const g = geist(el, r, `inset(${oben}% 0 ${unten}% 0)`);
        const richtung = i % 2 ? 1 : -1, weite = (60 + Math.random() * 160) * richtung, verzug = Math.random() * 70;
        g.animate([
            { transform: 'translateX(0)', opacity: 1, filter: 'blur(0)' },
            { transform: `translateX(${weite * 0.25}px)`, opacity: 0.9, filter: 'blur(0)', offset: 0.25 },
            { transform: `translateX(${weite}px) scaleY(.4)`, opacity: 0, filter: 'blur(3px)' },
        ], { duration: 520 + Math.random() * 180, delay: verzug, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished.then(() => g.remove(), () => g.remove());
    }
    // Funken aus der Zeile – Sortenfarbe, ein paar Spektrum-Lichter
    const boden = Math.min(innerHeight - 6, r.bottom + 46);
    const anzahl = Math.min(160, Math.round(r.width / 4));
    for (let i = 0; i < anzahl; i++) {
        funken.push({ x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 160,
            leben: 0, max: 0.9 + Math.random() * 0.5, farbe: Math.random() < 0.8 ? farbe : SPEKTRUM[i % 5], groesse: 1.2 + Math.random() * 1.6, boden });
    }
    wellen.push({ x: r.left + r.width / 2, y: boden, r: 10, max: r.width * 0.45, farbe, t: 0.1 });
    bereit();
    starte();
}
/** Verschieben: Zeile wird zum Lichtstrahl und fliegt als Komet ins Ziel; das Ziel federt beim Auftreffen. */
export function strahl(el, ziel, farbe = farbeVon(el)) {
    if (RUHIG || !el)
        return;
    const r = el.getBoundingClientRect();
    if (!r.width)
        return;
    const g = geist(el, r);
    g.animate([
        { transform: 'scale(1,1)', opacity: 1, filter: 'brightness(1)' },
        { transform: 'scale(1,.06)', opacity: 1, filter: 'brightness(2.2)', offset: 0.55 },
        { transform: 'scale(.02,.04)', opacity: 0, filter: 'brightness(3)' },
    ], { duration: 360, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' }).finished.then(() => g.remove(), () => g.remove());
    const zr = ziel?.getBoundingClientRect();
    const sx = r.left + r.width / 2, sy = r.top + r.height / 2;
    const zx = zr ? zr.left + Math.min(zr.width / 2, 40) : sx, zy = zr ? zr.top + zr.height / 2 : sy - 200;
    setTimeout(() => {
        kometen.push({ spur: [], t: 0, dauer: 0.55, p0: [sx, sy], p1: [(sx + zx) / 2, Math.min(sy, zy) - 140], p2: [zx, zy], farbe, fertig: () => { if (ziel)
                aufprall(ziel, farbe); } });
        bereit();
        starte();
    }, 260);
}
/** Ziel nimmt etwas auf: kurzer Federstoß und Leuchtring. */
export function aufprall(el, farbe = '#ecc98f') {
    if (RUHIG)
        return;
    el.style.setProperty('--licht', farbe);
    el.animate([
        { transform: 'scale(1)', boxShadow: `inset 0 0 0 1px ${farbe}` },
        { transform: 'scale(1.06)', boxShadow: `inset 0 0 0 2px ${farbe}`, offset: 0.25 },
        { transform: 'scale(.98)', offset: 0.55 },
        { transform: 'scale(1)', boxShadow: 'inset 0 0 0 0 transparent' },
    ], { duration: 650, easing: 'linear' });
}
/** Ordner löschen: in Splitter brechen, die mit Schwerkraft fallen und sich drehen. */
export function zerbrechen(el, farbe = '#ec5a3f') {
    if (RUHIG || !el)
        return;
    const r = el.getBoundingClientRect();
    if (!r.width)
        return;
    const spalten = 6, reihen = 2;
    for (let a = 0; a < spalten; a++)
        for (let b = 0; b < reihen; b++) {
            const l = (a / spalten) * 100, re = 100 - ((a + 1) / spalten) * 100, o = (b / reihen) * 100, u = 100 - ((b + 1) / reihen) * 100;
            const g = geist(el, r, `inset(${o}% ${re}% ${u}% ${l}%)`);
            const vx = (a - spalten / 2) * (18 + Math.random() * 30), fall = innerHeight - r.top, dreh = (Math.random() - 0.5) * 90;
            g.animate([
                { transform: 'translate(0,0) rotate(0)', opacity: 1 },
                { transform: `translate(${vx * 0.3}px,-${10 + Math.random() * 16}px) rotate(${dreh * 0.2}deg)`, opacity: 1, offset: 0.18 },
                { transform: `translate(${vx}px,${fall}px) rotate(${dreh}deg)`, opacity: 0 },
            ], { duration: 900 + Math.random() * 300, delay: a * 25, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' }).finished.then(() => g.remove(), () => g.remove());
        }
    for (let i = 0; i < 60; i++)
        funken.push({ x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height, vx: (Math.random() - 0.5) * 160, vy: -100 - Math.random() * 120,
            leben: 0, max: 1.1, farbe: i % 3 ? farbe : '#ecc98f', groesse: 1.5, boden: innerHeight - 4 });
    bereit();
    starte();
}
/**
 * FLIP mit Federkraft: Lage der Elemente merken, umbauen lassen, dann gleiten die übrigen mit Gewicht an ihren neuen Platz.
 * `liste` = Behälter, `schluessel` = Attribut, das ein Element wiedererkennt (z. B. data-id).
 */
export function nachruecken(liste, auswahl, schluessel, umbauen) {
    if (RUHIG || !liste) {
        umbauen();
        return;
    }
    const vorher = new Map();
    for (const el of liste.querySelectorAll(auswahl)) {
        const k = schluessel(el);
        if (k)
            vorher.set(k, el.getBoundingClientRect().top);
    }
    umbauen();
    let i = 0;
    for (const el of liste.querySelectorAll(auswahl)) {
        const k = schluessel(el), alt = k ? vorher.get(k) : undefined;
        if (alt === undefined)
            continue;
        const d = alt - el.getBoundingClientRect().top;
        if (Math.abs(d) < 1)
            continue;
        // Feder als Keyframes (Masse 1, k 220, d 18) – berechnet, kein Standard-Easing
        const bilder = [];
        let x = d, v = 0;
        for (let s = 0; s < 60; s++) {
            bilder.push({ transform: `translateY(${x.toFixed(2)}px)` });
            const a = -220 * x - 18 * v;
            v += a / 60;
            x += v / 60;
            if (Math.abs(x) < 0.3 && Math.abs(v) < 2)
                break;
        }
        bilder.push({ transform: 'translateY(0)' });
        el.animate(bilder, { duration: bilder.length * (1000 / 60), delay: Math.min(8, i++) * 18, easing: 'linear' });
    }
}
