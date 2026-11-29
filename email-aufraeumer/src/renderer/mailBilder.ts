// Persönliche Bilder der gestalteten Mail – werden erst beim Schreiben auf dem eigenen Gerät erzeugt
// (Name, Ort, Datum stehen so nie im öffentlichen Code):
//  • Kopfbild: der nächtliche See mit den Lichtsäulen, darüber wie auf einem Kinoplakat Name, Spektrum-Haarlinie,
//    Ort und das Datum als große, leichte Tageszahl
//  • Signatur: der Name als Neon-Leuchtschrift (Quicksand) über dem Wasser, mit Spiegelbild in den Wellen
//  • Symbole für die Knöpfe „Anrufen“ und „WhatsApp“
// Alles in 4-facher Auflösung (2400 px breit, angezeigt mit 600 px) – scharf auf jedem Bildschirm.
// Läuft im PC-Programm und in der Handy-App (beide Chromium).

const SPEKTRUM = ['#5fd38a', '#4fc3b8', '#f6c945', '#f59a3c', '#ec5a3f'];
const HELL = '#f3efe8', LEISE = '#8a909a', AKZENT = '#f6c945';
const SCHRIFT = 'TMQuicksand';
const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export interface MailBildDaten { name: string; ort: string; datum: Date }
export interface MailBilder { kopf: string; signatur: string; anruf: string; whatsapp: string } // data:-URLs

let schrift: Promise<void> | null = null;
function schriftLaden(basis: string): Promise<void> {
  if (!schrift) {
    const f = new FontFace(SCHRIFT, `url(${basis}fonts/quicksand.ttf)`, { weight: '300 700' });
    schrift = f.load().then((ff) => { (document.fonts as any).add(ff); }).catch(() => { schrift = null; });
  }
  return schrift!;
}
const bilder = new Map<string, Promise<HTMLImageElement>>();
function bild(url: string): Promise<HTMLImageElement> {
  if (!bilder.has(url)) bilder.set(url, new Promise((ok, fehler) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fehler; i.src = url; }));
  return bilder.get(url)!;
}
function leinwand(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, x: c.getContext('2d')! as CanvasRenderingContext2D & { letterSpacing: string } };
}

/** Kopfbild: See + Name/Ort/Datum im Nachthimmel. */
async function kopfbild(basis: string, d: MailBildDaten): Promise<string> {
  const see = await bild(`${basis}post/nachtsee.jpg`);
  const { c, x } = leinwand(2400, 1200);
  x.drawImage(see, 0, 0, 2400, 1200);
  const L = 128, R = 2400 - 128, T = 176;
  // Name: gesperrte Versalien, leichtes Leuchten
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  x.font = `500 66px ${SCHRIFT}`; x.letterSpacing = '18px';
  x.shadowColor = 'rgba(243,239,232,.28)'; x.shadowBlur = 28;
  x.fillStyle = HELL; x.fillText((d.name || 'Tiry').toUpperCase(), L, T);
  x.shadowBlur = 0;
  // Spektrum-Haarlinie
  SPEKTRUM.forEach((f, i) => { x.fillStyle = f; x.fillRect(L + i * 76, T + 44, 60, 7); });
  // Ort
  if (d.ort) { x.font = `600 38px ${SCHRIFT}`; x.letterSpacing = '12px'; x.fillStyle = LEISE; x.fillText(d.ort.toUpperCase(), L, T + 124); }
  // Datum: große, leichte Tageszahl rechts; Wochentag (Akzent) und Monat · Jahr links daneben, getrennt durch eine Haarlinie
  const tag = String(d.datum.getDate()).padStart(2, '0');
  x.font = `300 230px ${SCHRIFT}`; x.letterSpacing = '-6px'; x.textAlign = 'right';
  x.shadowColor = 'rgba(243,239,232,.22)'; x.shadowBlur = 36;
  x.fillStyle = HELL; x.fillText(tag, R, T + 96);
  x.shadowBlur = 0;
  const zahlB = x.measureText(tag).width;
  const linieX = R - zahlB - 44;
  x.fillStyle = 'rgba(243,239,232,.16)'; x.fillRect(linieX, T - 104, 3, 210);
  x.font = `700 38px ${SCHRIFT}`; x.letterSpacing = '10px'; x.fillStyle = AKZENT;
  x.fillText(TAGE[d.datum.getDay()].toUpperCase(), linieX - 40, T - 26);
  x.font = `600 38px ${SCHRIFT}`; x.fillStyle = LEISE;
  x.fillText(`${MONATE[d.datum.getMonth()].toUpperCase()} ${d.datum.getFullYear()}`, linieX - 40, T + 44);
  return c.toDataURL('image/jpeg', 0.9);
}

/** Signatur: Name als Neon-Leuchtschrift über dem Nachtwasser, mit Spiegelbild in den Wellen. */
async function signaturbild(basis: string, d: MailBildDaten): Promise<string> {
  const wasser = await bild(`${basis}post/wasser.jpg`);
  const W = 2400, H = 760, HORIZONT = Math.round(H * 0.66), L = 128;
  const text = d.name || 'Tiry';
  // Schriftgröße so, dass der Name sicher passt
  const mess = leinwand(10, 10).x;
  let groesse = 250;
  const setze = (ctx: CanvasRenderingContext2D & { letterSpacing: string }, g: number) => { ctx.font = `300 ${g}px ${SCHRIFT}`; ctx.letterSpacing = `${Math.round(g * 0.08)}px`; };
  setze(mess, groesse);
  const breite = mess.measureText(text).width;
  if (breite > W - 2 * L) { groesse = Math.floor(groesse * (W - 2 * L) / breite); setze(mess, groesse); }
  const textB = mess.measureText(text).width;
  const grund = HORIZONT + Math.round(groesse * 0.1);   // Schrift steht auf dem Wasser

  // Röhre: Schrift in Spektrum-Farben, gleichmäßig verdünnt (wie gebogenes Neonglas)
  const roehre = leinwand(W, H);
  setze(roehre.x, groesse);
  const verlauf = roehre.x.createLinearGradient(L, 0, L + textB, 0);
  SPEKTRUM.forEach((f, i) => verlauf.addColorStop(i / (SPEKTRUM.length - 1), f));
  roehre.x.fillStyle = verlauf; roehre.x.textBaseline = 'alphabetic';
  roehre.x.fillText(text, L, grund);
  roehre.x.globalCompositeOperation = 'destination-out';
  roehre.x.lineWidth = groesse * 0.016; roehre.x.lineJoin = 'round'; roehre.x.strokeStyle = '#000';
  roehre.x.strokeText(text, L, grund);
  // heller Kern
  const kern = leinwand(W, H);
  kern.x.drawImage(roehre.c, 0, 0);
  kern.x.globalCompositeOperation = 'destination-out';
  kern.x.lineWidth = groesse * 0.05; kern.x.lineJoin = 'round';
  setze(kern.x, groesse); kern.x.strokeText(text, L, grund);
  kern.x.globalCompositeOperation = 'source-atop'; kern.x.fillStyle = 'rgba(255,250,240,.75)'; kern.x.fillRect(0, 0, W, H);

  // Leuchten: Röhre + weiche Lichthöfe
  const licht = leinwand(W, H);
  licht.x.globalCompositeOperation = 'lighter';
  for (const [blur, a] of [[90, 0.55], [34, 0.8], [12, 1], [4, 1]] as const) { licht.x.filter = `blur(${blur}px)`; licht.x.globalAlpha = a; licht.x.drawImage(roehre.c, 0, 0); }
  licht.x.filter = 'none'; licht.x.globalAlpha = 1;
  licht.x.drawImage(roehre.c, 0, 0); licht.x.drawImage(roehre.c, 0, 0); licht.x.drawImage(kern.c, 0, 0);

  const { c, x } = leinwand(W, H);
  x.drawImage(wasser, 0, 0, W, H);
  x.globalCompositeOperation = 'lighter';
  // Licht nur über dem Wasser (darunter kommt das Spiegelbild)
  x.save(); x.beginPath(); x.rect(0, 0, W, grund + 6); x.clip(); x.drawImage(licht.c, 0, 0); x.restore();
  // Spiegelbild: Zeile für Zeile gespiegelt, von Wellen versetzt, in Streifen zerbrochen, nach unten schwächer
  const tief = H - grund;
  const refl = leinwand(W, H);
  for (let r = 0; r < tief; r++) {
    const quelle = grund - r * 1.05;
    if (quelle < 0) break;
    const welle = Math.sin(r * 0.23) * (2 + r * 0.09) + Math.sin(r * 0.061 + 1.7) * r * 0.06;
    const streifen = 0.5 + 0.5 * Math.sin(r * 0.62 + Math.sin(r * 0.11) * 2);
    refl.x.globalAlpha = Math.max(0, 0.62 * Math.exp(-r / 120) * (0.35 + 0.65 * streifen));
    refl.x.drawImage(licht.c, 0, quelle, W, 1.05, welle, grund + r, W, 1);
  }
  x.filter = 'blur(2px)'; x.drawImage(refl.c, 0, 0); x.filter = 'none';
  x.globalCompositeOperation = 'source-over';
  // Ränder weich in die Mail-Fläche
  const rand = (x0: number, y0: number, x1: number, y1: number) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(11,14,18,1)'); g.addColorStop(1, 'rgba(11,14,18,0)'); return g; };
  x.fillStyle = rand(0, H, 0, H - 120); x.fillRect(0, H - 120, W, 120);
  x.fillStyle = rand(0, 0, 0, 70); x.fillRect(0, 0, W, 70);
  return c.toDataURL('image/jpeg', 0.9);
}

/** Symbole für die Knöpfe: Telefonhörer und WhatsApp-Sprechblase (eigene, schlichte Zeichnungen). */
function symbol(art: 'anruf' | 'whatsapp', farbe: string): string {
  const { c, x } = leinwand(96, 96);
  x.scale(4, 4); // 24er-Raster
  const hoerer = new Path2D('M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.4 0 .7-.2 1z');
  x.fillStyle = farbe;
  if (art === 'anruf') { x.fill(hoerer); }
  else {
    // Sprechblase (Kreis mit Spitze unten links) + kleiner Hörer innen
    x.lineWidth = 1.9; x.strokeStyle = farbe; x.lineJoin = 'round';
    x.beginPath(); x.arc(12.4, 11.6, 8.6, Math.PI * 0.72, Math.PI * 2.62); x.lineTo(3.2, 21.2); x.closePath(); x.stroke();
    x.save(); x.translate(7.1, 6.6); x.scale(0.46, 0.46); x.fill(hoerer); x.restore();
  }
  return c.toDataURL('image/png');
}

/** Alle Bilder für eine Mail. basis = Pfad, unter dem „post/…“ und „fonts/…“ liegen (PC: '', Handy: './'). */
export async function mailBilder(basis: string, d: MailBildDaten): Promise<MailBilder> {
  await schriftLaden(basis);
  const [kopf, signatur] = await Promise.all([kopfbild(basis, d), signaturbild(basis, d)]);
  return { kopf, signatur, anruf: symbol('anruf', '#0b0e12'), whatsapp: symbol('whatsapp', '#25d366') };
}

/** data:-URL → Bytes (zum Einbetten in die Mail). */
export function dataZuBytes(url: string): Uint8Array {
  const b = atob(url.slice(url.indexOf(',') + 1));
  const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
