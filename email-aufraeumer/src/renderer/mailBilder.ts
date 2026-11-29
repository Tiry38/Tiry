// Persönliche Bilder der gestalteten Mail – werden erst beim Schreiben auf dem eigenen Gerät erzeugt
// (Name, Ort, Datum stehen so nie im öffentlichen Code):
//  • Kopfbild: der nächtliche See mit den Lichtsäulen, darüber wie auf einem Kinoplakat Name, Spektrum-Haarlinie,
//    Ort und das Datum als große, leichte Tageszahl
//  • Signatur: der Name als Neon-Leuchtschrift (Quicksand) über dem Wasser, mit Spiegelbild in den Wellen
//  • Knöpfe „Anrufen“ und „WhatsApp“ als Licht auf dem Wasser (Leuchtröhren-Symbol + Wort, mit Spiegelbild)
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
/** Kurz Luft holen: dem Browser Zeit für Eingaben und Bildaufbau geben. */
const pause = () => new Promise<void>((r) => setTimeout(r, 16));
/** Bild kodieren ohne die Oberfläche anzuhalten (toBlob arbeitet im Hintergrund). */
function alsUrl(c: HTMLCanvasElement, typ: 'image/jpeg' | 'image/png'): Promise<string> {
  return new Promise((ok, fehler) => c.toBlob((b) => {
    if (!b) { fehler(new Error('Bild konnte nicht erzeugt werden')); return; }
    const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => fehler(r.error); r.readAsDataURL(b);
  }, typ, 0.9));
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
  // Wie ein Filmtitel im Nachthimmel: Name in ruhiger Schrift (kein Versalien-Etikett), darunter der Ort leise;
  // rechts das Datum als große, leichte Zahl mit Wochentag und Monat in normaler Schreibweise.
  const L = 128, R = 2400 - 128, T = 196;
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  x.font = `500 84px ${SCHRIFT}`; x.letterSpacing = '0px';
  x.shadowColor = 'rgba(243,239,232,.30)'; x.shadowBlur = 30;
  x.fillStyle = HELL; x.fillText(d.name || 'Tiry', L, T);
  x.shadowBlur = 0;
  if (d.ort) { x.font = `400 52px ${SCHRIFT}`; x.fillStyle = LEISE; x.fillText(d.ort, L, T + 78); }
  const tag = String(d.datum.getDate());
  x.textAlign = 'right';
  x.font = `300 250px ${SCHRIFT}`; x.letterSpacing = '-4px';
  x.shadowColor = 'rgba(243,239,232,.25)'; x.shadowBlur = 40;
  x.fillStyle = HELL; x.fillText(tag, R, T + 96);
  x.shadowBlur = 0;
  const zahlB = x.measureText(tag).width;
  x.letterSpacing = '0px';
  x.font = `500 52px ${SCHRIFT}`; x.fillStyle = HELL;
  x.fillText(TAGE[d.datum.getDay()], R - zahlB - 36, T - 4);
  x.font = `400 52px ${SCHRIFT}`; x.fillStyle = LEISE;
  x.fillText(`${MONATE[d.datum.getMonth()]} ${d.datum.getFullYear()}`, R - zahlB - 36, T + 74);
  return alsUrl(c, 'image/jpeg');
}

/** Licht einer Röhren-Ebene: scharfe Röhre + weiche Lichthöfe (Höfe in Viertel-Auflösung – spart Rechenzeit). */
function leuchten(roehre: HTMLCanvasElement, kern: HTMLCanvasElement | null, W: number, H: number, staerke = 1, weite = 1) {
  const licht = leinwand(W, H);
  licht.x.globalCompositeOperation = 'lighter';
  const klein = leinwand(Math.ceil(W / 4), Math.ceil(H / 4));
  klein.x.globalCompositeOperation = 'lighter';
  for (const [blur, a] of [[110, 0.5], [44, 0.6], [16, 0.7]] as const) { klein.x.filter = `blur(${(blur * weite) / 4}px)`; klein.x.globalAlpha = a * staerke; klein.x.drawImage(roehre, 0, 0, W / 4, H / 4); }
  licht.x.imageSmoothingQuality = 'high'; licht.x.drawImage(klein.c, 0, 0, W, H);
  licht.x.filter = 'blur(5px)'; licht.x.globalAlpha = 0.6; licht.x.drawImage(roehre, 0, 0);
  licht.x.filter = 'none'; licht.x.globalAlpha = 1;
  licht.x.drawImage(roehre, 0, 0); if (kern) licht.x.drawImage(kern, 0, 0);
  return licht.c;
}

/** Licht auf das Wasser setzen: oben direkt, darunter als Spiegelbild (gestreckt, von Wellen versetzt, in Streifen). */
async function aufsWasser(x: CanvasRenderingContext2D, licht: HTMLCanvasElement, grund: number, W: number, H: number) {
  x.globalCompositeOperation = 'lighter';
  x.save(); x.beginPath(); x.rect(0, 0, W, grund + 6); x.clip(); x.drawImage(licht, 0, 0); x.restore();
  // klares Spiegelbild: fast echte Spiegelung (leicht gestreckt), sanfte Wellen, nur leichte Glanzstreifen
  const weich = leinwand(W, H);
  weich.x.filter = 'blur(1px)'; weich.x.drawImage(licht, 0, 0); weich.x.filter = 'none';
  const refl = leinwand(W, H);
  for (let r = 0; r < H - grund; r++) {
    const quelle = grund - r * 0.9;
    if (quelle < 0) break;
    const welle = Math.sin(r * 0.21) * (1.2 + r * 0.035) + Math.sin(r * 0.05 + 1.7) * r * 0.025;
    const streifen = 0.72 + 0.28 * Math.sin(r * 0.5 + Math.sin(r * 0.08) * 2);
    refl.x.globalAlpha = Math.min(1, 0.78 * Math.exp(-r / 170) * streifen);
    refl.x.drawImage(weich.c, 0, quelle, W, 1, welle, grund + r, W, 1);
    if (r % 60 === 59) await pause();
  }
  x.filter = 'blur(0.8px)'; x.drawImage(refl.c, 0, 0); x.filter = 'none';
  x.globalCompositeOperation = 'source-over';
}

/** Ränder weich in die Mail-Fläche (#0b0e12). */
function raender(x: CanvasRenderingContext2D, W: number, H: number, oben: number, unten: number, seite: number) {
  const g = (x0: number, y0: number, x1: number, y1: number) => { const v = x.createLinearGradient(x0, y0, x1, y1); v.addColorStop(0, 'rgba(11,14,18,1)'); v.addColorStop(1, 'rgba(11,14,18,0)'); return v; };
  if (oben) { x.fillStyle = g(0, 0, 0, oben); x.fillRect(0, 0, W, oben); }
  if (unten) { x.fillStyle = g(0, H, 0, H - unten); x.fillRect(0, H - unten, W, unten); }
  if (seite) { x.fillStyle = g(0, 0, seite, 0); x.fillRect(0, 0, seite, H); x.fillStyle = g(W, 0, W - seite, 0); x.fillRect(W - seite, 0, seite, H); }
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
  const grund = HORIZONT + Math.round(groesse * 0.1);   // hier steht die Schrift auf dem Wasser
  // tiefster Punkt der Schrift (Unterlängen von g, j, p, y) liegt genau auf dem Wasser – nichts wird abgeschnitten
  const zeile = grund - Math.ceil(mess.measureText(text).actualBoundingBoxDescent);

  // Röhre: Schrift in Spektrum-Farben, gleichmäßig verdünnt (wie gebogenes Neonglas)
  const roehre = leinwand(W, H);
  setze(roehre.x, groesse);
  const verlauf = roehre.x.createLinearGradient(L, 0, L + textB, 0);
  SPEKTRUM.forEach((f, i) => verlauf.addColorStop(i / (SPEKTRUM.length - 1), f));
  roehre.x.fillStyle = verlauf; roehre.x.textBaseline = 'alphabetic';
  roehre.x.fillText(text, L, zeile);
  roehre.x.globalCompositeOperation = 'destination-out';
  roehre.x.lineWidth = groesse * 0.006; roehre.x.lineJoin = 'round'; roehre.x.strokeStyle = '#000';
  roehre.x.strokeText(text, L, zeile);
  // heller Kern
  const kern = leinwand(W, H);
  kern.x.drawImage(roehre.c, 0, 0);
  kern.x.globalCompositeOperation = 'destination-out';
  kern.x.lineWidth = groesse * 0.05; kern.x.lineJoin = 'round';
  setze(kern.x, groesse); kern.x.strokeText(text, L, zeile);
  kern.x.globalCompositeOperation = 'source-atop'; kern.x.fillStyle = 'rgba(255,250,240,.22)'; kern.x.fillRect(0, 0, W, H);

  await pause();
  const licht = leuchten(roehre.c, kern.c, W, H);
  await pause();
  const { c, x } = leinwand(W, H);
  x.drawImage(wasser, 0, 0, W, H);
  await aufsWasser(x, licht, grund, W, H);
  raender(x, W, H, 70, 120, 0);
  return alsUrl(c, 'image/jpeg');
}

const HOERER = 'M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.4 0 .7-.2 1z';

/**
 * Knopf als Licht auf dem Wasser (kein Kasten, keine Umrandung): Symbol als Leuchtröhre (Hörer in Bernstein,
 * Sprechblase in WhatsApp-Grün), daneben das Wort, beides spiegelt sich im Wasser. 1080 × 300 (angezeigt 270 × 75).
 */
async function knopfbild(_basis: string, art: 'anruf' | 'whatsapp'): Promise<string> {
  const W = 1080, H = 300, grund = 190;
  const farbe = art === 'anruf' ? '#f6c945' : '#25d366';
  const roehre = leinwand(W, H);
  const r = roehre.x;
  r.strokeStyle = farbe; r.lineWidth = 1.15; r.lineJoin = 'round'; r.lineCap = 'round';
  r.save(); r.translate(96, grund - 150); r.scale(6, 6);
  const hoerer = new Path2D(HOERER);
  if (art === 'anruf') r.stroke(hoerer);
  else {
    r.beginPath(); r.arc(12.4, 11.6, 9.2, Math.PI * 0.74, Math.PI * 2.6); r.lineTo(2.6, 21.6); r.closePath(); r.stroke();
    r.save(); r.translate(7.0, 6.4); r.scale(0.47, 0.47); r.lineWidth = 2.4; r.stroke(hoerer); r.restore();
  }
  r.restore();
  // Wort: leichte Schrift, die Farbe der Röhre leuchtet leise mit
  r.font = `400 88px ${SCHRIFT}`; (r as any).letterSpacing = '1px'; r.textBaseline = 'alphabetic';
  r.fillStyle = HELL; r.fillText(art === 'anruf' ? 'Anrufen' : 'WhatsApp', 280, grund - 44);
  await pause();
  const licht = leuchten(roehre.c, null, W, H, 0.8, 0.45);
  await pause();
  // Durchsichtiges PNG: nur das Licht selbst, keine Bildfläche → nirgends ein Kasten oder Rahmen
  const { c, x } = leinwand(W, H);
  await aufsWasser(x, licht, grund, W, H);
  // zu den Rändern hin ausblenden und feinsten Dunst (unter der Sichtbarkeitsgrenze) ganz entfernen
  x.globalCompositeOperation = 'destination-in';
  const maske = (x0: number, y0: number, x1: number, y1: number) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); return g; };
  const m = leinwand(W, H); m.x.fillStyle = '#000'; m.x.fillRect(0, 0, W, H);
  m.x.globalCompositeOperation = 'destination-in';
  m.x.fillStyle = maske(0, 0, 70, 0); m.x.fillRect(0, 0, W, H);
  m.x.fillStyle = maske(W, 0, W - 90, 0); m.x.fillRect(0, 0, W, H);
  m.x.fillStyle = maske(0, H, 0, H - 90); m.x.fillRect(0, 0, W, H);
  x.drawImage(m.c, 0, 0);
  x.globalCompositeOperation = 'source-over';
  const px = x.getImageData(0, 0, W, H);
  for (let i = 3; i < px.data.length; i += 4) if (px.data[i] < 10) px.data[i] = 0;
  x.putImageData(px, 0, 0);
  return alsUrl(c, 'image/png');
}

/** Alle Bilder für eine Mail. basis = Pfad, unter dem „post/…“ und „fonts/…“ liegen (PC: '', Handy: './'). */
const fertig = new Map<string, Promise<MailBilder>>();
export async function mailBilder(basis: string, d: MailBildDaten): Promise<MailBilder> {
  // gleiche Daten am selben Tag → fertige Bilder wiederverwenden (Schreibfenster öffnet sofort)
  const schluessel = `${basis}|${d.name}|${d.ort}|${d.datum.toDateString()}`;
  if (!fertig.has(schluessel)) { fertig.set(schluessel, erzeugen(basis, d)); fertig.get(schluessel)!.catch(() => fertig.delete(schluessel)); }
  return fertig.get(schluessel)!;
}
async function erzeugen(basis: string, d: MailBildDaten): Promise<MailBilder> {
  await schriftLaden(basis);
  // nacheinander mit Pausen – die Oberfläche bleibt auch auf schwachen PCs bedienbar
  const kopf = await kopfbild(basis, d); await pause();
  const signatur = await signaturbild(basis, d); await pause();
  const anruf = await knopfbild(basis, 'anruf'); await pause();
  const whatsapp = await knopfbild(basis, 'whatsapp');
  return { kopf, signatur, anruf, whatsapp };
}

/** data:-URL → Bytes (zum Einbetten in die Mail). */
export function dataZuBytes(url: string): Uint8Array {
  const b = atob(url.slice(url.indexOf(',') + 1));
  const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
