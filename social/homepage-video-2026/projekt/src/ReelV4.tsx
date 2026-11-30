import React from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Assemble} from './Assemble';
import {LeafField} from './Leaves';
import {Phone} from './Phone';
import {Type} from './Type';
import {T, clamp, easeIO, easeOut3} from './theme';
import logoTiles from './logo-tiles.json';
import radTiles from './rad-tiles.json';

// ===== Fassung 2 (Tiry 29.11.2026): Einleitung „neue Homepage“, „Auf Lager“ als Hauptrolle, ruhiger, mit Überbegriff + Info =====
// 96 BPM: 1 Takt = 2,5 s = 75 Bilder. Schnitte auf Taktanfänge.
export const DUR4 = 2100; // 70 s
export const B = (n: number) => n * 75;
export const S4 = {
  bang: [0, B(1)], homepage: [B(1), B(4)], lager: [B(4), B(17)], drei: [B(17), B(19)], treffen: [B(19), B(21)], marken: [B(21), B(23)], termin: [B(23), B(25)], ende: [B(25), DUR4],
} as const;
export const TAKE_B = B(4) + 525; // 27,5 s: Laub-Übergang von Aufnahme A zu Aufnahme B
export const TAB_START = 6.0; // Sekunde in v4-home.mp4 (Showroom-Verwandlung im Bild)

export type V4Props = {feed: boolean; bgm: boolean; ton: boolean};

export const useFonts = () => {
  const [h] = React.useState(() => delayRender('Schriften'));
  React.useEffect(() => {
    const a = new FontFace('Outfit', `url(${staticFile('marke/outfit-latin.woff2')})`, {weight: '300 900'});
    a.load().then(x => {document.fonts.add(x); continueRender(h);});
  }, [h]);
};
export const fadeIO = (f: number, a: number, b: number, fi = 12, fo = 12) =>
  interpolate(f, [a - fi, a, b, b + fo], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

// Live-Herbstallee der Seite als Raum
const Plate: React.FC<{H: number}> = ({H}) => {
  const seg = (src: string, from: number, dur: number, start: number, rate: number, fi = 12) => (
    <Sequence from={from} durationInFrames={dur} layout="none">
      <AbsoluteFill style={{opacity: 1}}>
        <OffthreadVideo src={staticFile(src)} startFrom={Math.round(start * 30)} playbackRate={rate} muted style={{position: 'absolute', width: 1080, height: 1920, top: (H - 1920) / 2, objectFit: 'cover'}} />
      </AbsoluteFill>
    </Sequence>
  );
  return (
    <AbsoluteFill style={{filter: 'saturate(1.05)'}}>
      {seg('clips/allee.mp4', 0, 612, 0, 0.48)}
      {seg('clips/allee-maus.mp4', 600, 612, 0, 0.3)}
      {seg('clips/allee-nass.mp4', 1200, 900, 0, 0.26)}
    </AbsoluteFill>
  );
};

export const Cursor: React.FC<{x: number; y: number; o: number; s?: number; down?: number}> = ({x, y, o, s = 1, down = 0}) => (
  <div style={{position: 'absolute', left: x - 3 * s, top: y - 2 * s, opacity: o}}>
    {down > 0 && <div style={{position: 'absolute', left: -26 * s + 3 * s, top: -26 * s + 2 * s, width: 52 * s, height: 52 * s, borderRadius: '50%', border: `${3 * s}px solid ${T.rot}`, transform: `scale(${0.4 + 1.2 * down})`, opacity: 1 - down}} />}
    <svg width={40 * s} height={52 * s} viewBox="0 0 23 30" style={{filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.35))', display: 'block'}}>
      <path d="M2 2 L2 24 L8 18.5 L12.5 28 L16 26.4 L11.6 17 L19.5 17 Z" fill={T.graphit} stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  </div>
);

export const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return <Img src={staticFile(`grain/g${f % 6}.png`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.06, mixBlendMode: 'overlay'}} />;
};

// Überbegriff + knappe Info-Zeile (ruhig, lange lesbar). Überbegriff fällt wie Laub ein, Info-Zeile gleitet weich nach.
export const Info: React.FC<{titel: string; info: string; from: number; to: number; y: number; k: number; seed: number; x?: number; w?: number}> = ({titel, info, from, to, y, k, seed, x = 64, w = 940}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (f < from - 2 || f > to + 30) return null;
  const sp = spring({frame: f - from - 10, fps, config: {damping: 20, stiffness: 80}});
  const out = clamp((f - to) / 14);
  return (
    <>
      <Type lines={[{t: titel, size: 92 * k}]} x={x} y={y} size={92} inF={from} outF={to} seed={seed} light />
      <div style={{position: 'absolute', left: x + 4, top: y + 104 * k, width: w, fontFamily: 'Outfit', fontWeight: 600, fontSize: 44 * k, lineHeight: 1.22, color: '#FFF4E4', letterSpacing: '-0.01em',
        textShadow: '0 2px 4px rgba(0,0,0,.6), 0 8px 28px rgba(0,0,0,.55)', opacity: clamp(sp * 1.4) * (1 - out), transform: `translateY(${(1 - sp) * 26 - out * 20}px)`}}>{info}</div>
    </>
  );
};

// Desktop-Fläche mit Kamera: Seitenpunkt (fx,fy) liegt auf Bildpunkt (tx,ty), Maßstab s
export type Cam = {t: number; s: number; fx: number; fy: number};
export const camAt = (keys: Cam[], t: number) => {
  if (t <= keys[0].t) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b.t) {const e = easeIO((t - a.t) / (b.t - a.t)); return {t, s: a.s + (b.s - a.s) * e, fx: a.fx + (b.fx - a.fx) * e, fy: a.fy + (b.fy - a.fy) * e};}
  }
  return keys[keys.length - 1];
};
export const DeskCam: React.FC<{W?: number; src: string; from: number; to: number; start: number; rate?: number; keys: Cam[]; W0: number; tx: number; ty: number; enter: number; exit: number; maus?: number[][]; klicks?: number[]; crop?: {x: number; y: number}; clipH?: number}> =
  ({W = 1080, src, from, to, start, rate = 1, keys, W0, tx, ty, enter, exit, maus, klicks = [], crop, clipH = 99999}) => {
  const f = useCurrentFrame();
  if (f < from - 20 || f > to + 20) return null;
  const t = start + ((f - from) / 30) * rate; // Sekunde in der Aufnahme
  const c = camAt(keys, t);
  const w = W0 * c.s, h = w * (1080 / 1920);
  const x = tx - c.fx * w, y = ty - c.fy * h;
  const fr = 10;
  const ry = -6 + 6 * enter - exit * 20, rx = 4 - 4 * enter;
  let cur: React.ReactNode = null;
  if (maus) {
    const i = Math.max(0, Math.min(maus.length - 1, Math.round(t * 30)));
    const [mx, my] = maus[i];
    const down = klicks.map(k => (t - k) / 0.45).find(d => d >= 0 && d < 1) ?? 0;
    cur = <Cursor x={x + fr + (mx / 1920) * (w - 2 * fr)} y={y + fr + (my / 1080) * (h - 2 * fr)} o={enter * (1 - exit)} s={1.25} down={down} />;
  }
  const fade = `linear-gradient(180deg, #000 0px, #000 ${clipH - 90}px, transparent ${clipH}px)`;
  return (
    <div style={{position: 'absolute', inset: 0, WebkitMaskImage: fade, maskImage: fade}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: '100%', perspective: 2600, opacity: enter * (1 - exit)}}>
        <div style={{position: 'absolute', left: x, top: y + (1 - enter) * 260, width: w, height: h, transform: `rotateY(${ry}deg) rotateX(${rx}deg) scale(${0.9 + 0.1 * enter})`, transformOrigin: `${c.fx * 100}% ${c.fy * 100}%`,
          ...(crop ? {WebkitMaskImage: `linear-gradient(90deg, #000 ${crop.x * 100 - 8}%, transparent ${crop.x * 100}%)`, maskImage: `linear-gradient(90deg, #000 ${crop.x * 100 - 8}%, transparent ${crop.x * 100}%)`} : {})}}>
         <div style={{position: 'absolute', inset: 0, ...(crop ? {WebkitMaskImage: `linear-gradient(180deg, #000 ${crop.y * 100 - 8}%, transparent ${crop.y * 100}%)`, maskImage: `linear-gradient(180deg, #000 ${crop.y * 100 - 8}%, transparent ${crop.y * 100}%)`} : {})}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: 16, background: `linear-gradient(120deg,#3a3e48,${T.graphit} 45%,#0d0f13)`, boxShadow: '0 50px 110px rgba(45,25,8,.45), inset 0 0 0 1.5px rgba(255,255,255,.1)'}} />
          <div style={{position: 'absolute', left: fr, top: fr, width: w - 2 * fr, height: h - 2 * fr, borderRadius: 10, overflow: 'hidden', background: T.papier}}>
            <Sequence from={from - 20} durationInFrames={to - from + 40} layout="none">
              <OffthreadVideo src={staticFile(src)} startFrom={Math.max(0, Math.round((start - (20 / 30) * rate) * 30))} playbackRate={rate} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
            </Sequence>
          </div>
         </div>
        </div>
      </div>
      {cur}
    </div>
  );
};

export const ReelV4: React.FC<V4Props> = ({feed, bgm, ton}) => {
  useFonts();
  const f = useCurrentFrame();
  const {fps, height: H} = useVideoConfig();
  const k = feed ? 0.82 : 1;
  const top = feed ? 60 : 250, bottom = feed ? 60 : 340;
  const infoY = H - bottom - (feed ? 200 : 250);

  // Mausbahnen der Lager-Aufnahmen A (Bestand) und B (i:SY, KTM, Details)
  type MD = {maus: number[][]; ev: [string, number][]};
  const [mA, setA] = React.useState<MD | null>(null);
  const [mB, setB] = React.useState<MD | null>(null);
  const [hM] = React.useState(() => delayRender('Maus'));
  React.useEffect(() => {
    const ld = (u: string) => fetch(staticFile(u)).then(r => r.json()).then(d => (d && d.ev ? d : {maus: [], ev: []})).catch(() => ({maus: [], ev: []}));
    Promise.all([ld('clips/v3-a-maus.json'), ld('clips/v4-b-maus.json')]).then(([a, b]) => {setA(a); setB(b); continueRender(hM);});
  }, [hM]);
  const kA = mA ? mA.ev.filter(e => /^klick/.test(e[0])).map(e => e[1]) : [];
  const kB = mB ? mB.ev.filter(e => /^klick/.test(e[0])).map(e => e[1]) : [];
  const ltA = (sec: number) => S4.lager[0] + Math.round(sec * 30);
  const ltB = (sec: number) => TAKE_B + Math.round(sec * 30);

  // ---- Akt 1: Bääm + Einleitung ----
  const homeIn = spring({frame: f - (S4.homepage[0] - 6), fps, config: {damping: 15, stiffness: 55, mass: 1.3}});
  const homeOut = easeIO((f - (B(3) - 4)) / 22);
  const radStart = B(3) + 4;

  // ---- Akt 2: Auf Lager ----
  const lagerIn = spring({frame: f - (S4.lager[0] + 2), fps, config: {damping: 16, stiffness: 60}});
  const lagerOut = easeIO((f - (S4.lager[1] - 12)) / 18);
  const W0 = 1000 * (feed ? 0.96 : 1);
  const camA: Cam[] = [
    {t: 0.0, s: 1.0, fx: 0.5, fy: 0.5},
    {t: 1.4, s: 1.85, fx: 0.38, fy: 0.12},
    {t: 2.5, s: 1.85, fx: 0.38, fy: 0.12},
    {t: 3.1, s: 1.0, fx: 0.5, fy: 0.5},
    {t: 4.9, s: 1.0, fx: 0.5, fy: 0.5},
    {t: 5.8, s: 1.5, fx: 0.42, fy: 0.36},
    {t: 6.8, s: 1.7, fx: 0.66, fy: 0.27},
    {t: 8.4, s: 1.35, fx: 0.5, fy: 0.5},
    {t: 10.5, s: 1.3, fx: 0.5, fy: 0.55},
    {t: 17.5, s: 1.3, fx: 0.5, fy: 0.55},
  ];
  const camB: Cam[] = [
    {t: 0.0, s: 1.75, fx: 0.34, fy: 0.6},
    {t: 2.4, s: 1.75, fx: 0.3, fy: 0.6},
    {t: 3.0, s: 1.35, fx: 0.5, fy: 0.5},
    {t: 6.4, s: 1.35, fx: 0.5, fy: 0.5},
    {t: 7.2, s: 1.75, fx: 0.38, fy: 0.3},
    {t: 8.4, s: 1.8, fx: 0.27, fy: 0.58},
    {t: 9.6, s: 1.3, fx: 0.5, fy: 0.5},
    {t: 10.6, s: 1.75, fx: 0.68, fy: 0.45},
    {t: 12.2, s: 1.85, fx: 0.67, fy: 0.66},
    {t: 15.5, s: 1.85, fx: 0.67, fy: 0.66},
  ];

  // ---- Akt 3 ----
  const dreiIn = spring({frame: f - (S4.drei[0] - 10), fps, config: {damping: 16, stiffness: 60}});
  const dreiOut = easeIO((f - (S4.drei[1] - 10)) / 18);
  const trIn = spring({frame: f - (S4.treffen[0] - 10), fps, config: {damping: 16, stiffness: 60}});
  const trOut = easeIO((f - (S4.treffen[1] - 10)) / 18);
  const phIn = spring({frame: f - (S4.treffen[0] + 14), fps, config: {damping: 16, stiffness: 60, mass: 1.2}});
  const termIn = fadeIO(f, S4.termin[0] + 4, S4.termin[1] - 4, 10, 10);
  const pw = 330 * k;

  return (
    <AbsoluteFill style={{background: T.papier, overflow: 'hidden'}}>
      <Plate H={H} />
      <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 38%, rgba(255,236,200,0) 55%, rgba(40,20,6,.30) 100%)'}} />
      {/* dunkler Grund unten für die Info-Zeilen (kein Kasten, weicher Übergang) */}
      <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(20,12,6,0) ${feed ? 55 : 58}%, rgba(20,12,6,.38) ${feed ? 80 : 80}%, rgba(20,12,6,.45) 100%)`, opacity: fadeIO(f, S4.homepage[0] + 20, S4.termin[1], 20, 20)}} />
      <LeafField W={1080} H={H} count={feed ? 30 : 40} seed={11} gusts={[0, B(4) - 6, TAKE_B - 4, B(25)]} />

      {/* === Akt 1: Logo oben (ab Bild 1), einladender Satz, Tablet mit der laufenden Startseite (Showroom-Verwandlung) === */}
      {f < B(3) + 16 && (() => {
        const out = easeIO((f - (B(3) - 6)) / 20);
        const lg = spring({frame: f + 6, fps, config: {damping: 20, stiffness: 120}});
        return <Img src={staticFile('marke/logo.png')} style={{position: 'absolute', left: (1080 - 430 * k) / 2, top: (feed ? 40 : top + 6) - out * 260, width: 430 * k, transform: `scale(${0.96 + 0.04 * lg})`, opacity: 1 - out, filter: 'drop-shadow(0 10px 18px rgba(40,22,8,.25)) drop-shadow(0 0 22px rgba(244,239,234,.7))'}} />;
      })()}
      <Type lines={[{t: 'Schau mal, was du', size: 92 * k}, {t: 'jetzt live siehst.', it: true, size: 92 * k, color: T.rot}]} x={64} y={feed ? 270 : top + 270} size={92} inF={4} outF={B(3) - 8} seed={2} lead={1.0} />
      {f < B(3) + 24 && (() => {
        const tin = spring({frame: f - 8, fps, config: {damping: 16, stiffness: 55, mass: 1.2}});
        const tout = easeIO((f - (B(3) - 8)) / 22);
        const tw = (feed ? 760 : 940), th = tw * (920 / 1366), bz = 16;
        const x = (1080 - tw) / 2, y = (feed ? 470 : top + 490) + (1 - tin) * 320 - tout * 120;
        return (
          <div style={{position: 'absolute', left: x, top: y, width: tw, height: th + 2 * bz, perspective: 2400, opacity: (1 - tout)}}>
            <div style={{position: 'absolute', inset: 0, transform: `rotateX(${8 - 8 * tin + tout * 30}deg) rotateY(${-6 + 6 * tin}deg) scale(${0.92 + 0.08 * tin - tout * 0.2})`, transformStyle: 'preserve-3d'}}>
              <div style={{position: 'absolute', inset: 0, borderRadius: 34, background: `linear-gradient(120deg,#3a3e48,${T.graphit} 45%,#0d0f13)`, boxShadow: '0 50px 110px rgba(45,25,8,.45), inset 0 0 0 1.5px rgba(255,255,255,.1)'}} />
              <div style={{position: 'absolute', left: bz, top: bz, width: tw - 2 * bz, height: th, borderRadius: 20, overflow: 'hidden', background: T.papier}}>
                <Sequence from={0} durationInFrames={B(3) + 30} layout="none">
                  <OffthreadVideo src={staticFile('clips/v4-home.mp4')} startFrom={Math.round(TAB_START * 30)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                </Sequence>
                <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(105deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.12) 42%, rgba(255,255,255,0) 54%)'}} />
              </div>
            </div>
          </div>
        );
      })()}
      <Info titel="Unsere neue Homepage" info="Mit vielen Vorteilen für dich: www.velo-center.de" from={10} to={B(3) - 8} y={infoY} k={k} seed={6} />

      {/* Bääm 2: Laub setzt sich zum Rad zusammen (KTM Macina Aera 872 LFC, Sage Green – aktuell, im Laden) */}
      <Assemble src="marke/rad-aera872.png" imgW={940 * k} imgH={940 * k * (radTiles.h / radTiles.w)} cx={540} cy={feed ? 640 : top + 700}
        cols={radTiles.cols} rows={radTiles.rows} tiles={radTiles.tiles as [number, number][]} from={{x: 540, y: H * 0.55, r: 700}} start={radStart} dur={62} seed={33} spreadToCamera={0.8} finalFade={10} hideAt={S4.lager[0] - 10} />
      <Type lines={[{t: 'Und was steht', size: 104 * k}, {t: 'gerade im Laden?', it: true, size: 104 * k, color: T.rot}]} x={60} y={top + (feed ? 0 : 20)} size={104} inF={B(3) + 8} outF={S4.lager[0] - 4} seed={7} lead={1.0} />

      {/* === Akt 2: Auf Lager – eine durchgehende Bedienung === */}
      <DeskCam src="clips/v3-a.mp4" from={S4.lager[0]} to={TAKE_B + 6} start={0} keys={camA} W0={W0} tx={540} ty={feed ? 470 : top + 520} enter={lagerIn} exit={easeIO((f - (TAKE_B - 10)) / 16)} clipH={infoY - 20} maus={mA && mA.maus.length ? mA.maus : undefined} klicks={kA} />
      <DeskCam src="clips/v4-b.mp4" from={TAKE_B} to={S4.lager[1]} start={0} keys={camB} W0={W0} tx={540} ty={feed ? 470 : top + 520} enter={easeIO((f - (TAKE_B + 2)) / 16)} exit={lagerOut} clipH={infoY - 20} maus={mB && mB.maus.length ? mB.maus : undefined} klicks={kB} />
      {f > TAKE_B - 22 && f < TAKE_B + 26 && <LeafField W={1080} H={H} count={16} seed={51} near gusts={[TAKE_B - 14]} speed={1.5} />}
      <Info titel="Auf Lager" info="Ein Klick im Menü, und du bist in unserem Live-Bestand." from={S4.lager[0] + 4} to={ltA(4.8)} y={infoY} k={k} seed={10} />
      <Info titel="Immer aktuell" info="Mit Stand-Datum und den aktuellen Sonderangeboten." from={ltA(5.0)} to={ltA(8.4)} y={infoY} k={k} seed={11} />
      <Info titel="Unser Bestand" info="Scroll durch alles, was gerade bei uns steht. Jedes Rad mit Preis." from={ltA(8.6)} to={TAKE_B - 10} y={infoY} k={k} seed={12} />
      <Info titel="Bald im Laden" info="Schon bestellt? Du siehst die voraussichtliche Lieferwoche." from={ltB(0.1)} to={ltB(2.4)} y={infoY} k={k} seed={13} />
      <Info titel="Farbe wählen" info="Jede Farbe mit Bild und Verfügbarkeit. Hier: i:SY Adventure in Opal Green." from={ltB(2.6)} to={ltB(6.6)} y={infoY} k={k} seed={14} />
      <Info titel="Suchen" info="Marke oder Modell eintippen. Die Liste filtert sofort." from={ltB(6.8)} to={ltB(9.0)} y={infoY} k={k} seed={17} />
      <Info titel="Alle Details" info="Größe, Farbe, Motor, Akku und Preis auf einen Blick." from={ltB(9.2)} to={ltB(12.1)} y={infoY} k={k} seed={15} />
      <Info titel="Probe fahren" info="Probefahrt per WhatsApp anfragen, direkt beim Rad." from={ltB(12.3)} to={S4.lager[1] - 10} y={infoY} k={k} seed={16} />

      {/* === Akt 3: E-Dreiräder + Handy === */}
      <DeskCam src="clips/v2-drei.mp4" from={S4.drei[0]} to={S4.drei[1]} start={4.6} rate={1.0} keys={[{t: 4.6, s: 1.45, fx: 0.4, fy: 0.42}, {t: 6.6, s: 1.45, fx: 0.4, fy: 0.42}, {t: 9.6, s: 1.35, fx: 0.48, fy: 0.62}]} W0={W0} tx={540} ty={feed ? 470 : top + 470} enter={dreiIn} exit={dreiOut} clipH={infoY - 20} />
      <Info titel="E-Dreiräder" info="Van Raam Easy Rider: kippt beim Anhalten nicht. Probe fahren bei uns." from={S4.drei[0] + 4} to={S4.drei[1] - 8} y={infoY} k={k} seed={20} />

      {/* i:SY-Treffen (nur Überschrift, Plakette, 283, Urkunde – keine Personenfotos) + Handy */}
      {/* i:SY-Treffen: Galerie fliegt weit weg und stark geneigt unter der Kamera durch – Menge sichtbar, keine Gesichter erkennbar */}
      {f >= S4.treffen[0] - 12 && f < S4.treffen[1] + 14 && (() => {
        const e = fadeIO(f, S4.treffen[0], S4.treffen[1], 12, 12);
        const gw = (feed ? 700 : 820), gh = gw * (1080 / 1920);
        return (
          <div style={{position: 'absolute', left: 0, top: feed ? 120 : top + 150, width: 1080, height: feed ? 700 : 950, perspective: 1000, opacity: e,
            WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 22%, #000 78%, transparent 100%)', maskImage: 'linear-gradient(180deg, transparent 0%, #000 22%, #000 78%, transparent 100%)'}}>
            <div style={{position: 'absolute', left: (1080 - gw) / 2, top: (feed ? 260 : 360), width: gw, height: gh, transform: `rotateX(66deg) rotateZ(-8deg) scale(${1.35 + 0.1 * easeIO((f - S4.treffen[0]) / 150)})`, transformOrigin: '50% 40%', filter: 'blur(3.2px) saturate(1.05)', boxShadow: '0 40px 80px rgba(40,22,8,.35)', borderRadius: 14, overflow: 'hidden'}}>
              <Sequence from={S4.treffen[0] - 12} durationInFrames={S4.treffen[1] - S4.treffen[0] + 26} layout="none">
                <OffthreadVideo src={staticFile('clips/v4-treffen.mp4')} startFrom={Math.round(2.6 * 30)} playbackRate={0.9} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
              </Sequence>
            </div>
          </div>
        );
      })()}
      {f > S4.treffen[0] + 10 && f < S4.treffen[1] + 16 && (
        <Phone x={1080 - pw - 34 + (1 - phIn) * 500} y={(feed ? 470 : top + 470) + (1 - phIn) * 300 - trOut * 900} w={pw} opacity={1 - trOut}
          rotY={fr => -20 + 8 * easeIO((fr - S4.treffen[0]) / 150)} rotX={() => 5} lift={fr => 12 + 8 * Math.sin(fr / 40)}
          screens={[{src: 'clips/treffen-handy.mp4', from: S4.treffen[0] + 10, to: S4.treffen[1] + 16, startFrom: 0.6, rate: 1.0}]} />
      )}
      <Info titel="Warst du dabei?" info="Such dich! 77 Fotos und Videos der i:SY-Treffen, sortiert nach Jahr." from={S4.treffen[0] + 6} to={S4.treffen[1] - 8} y={infoY} k={k} seed={21} />

      {/* Marken: Herstellerlogos fliegen aus der Tiefe der Allee ein (ohne Gudereit) */}
      {f >= S4.marken[0] - 10 && f < S4.marken[1] + 20 && (() => {
        const L = [['ktm', 0.08, 0.04, 400], ['isy', 0.56, 0.08, 340], ['vdv', 0.10, 0.30, 440], ['qio', 0.62, 0.33, 280], ['gudereit', 0.08, 0.52, 430], ['vanraam', 0.58, 0.55, 380], ['victoria', 0.10, 0.73, 320], ['stevens', 0.50, 0.86, 470]] as const;
        const out = easeIO((f - (S4.marken[1] - 12)) / 18);
        return (
          <div style={{position: 'absolute', left: 0, top: feed ? 60 : top + 20, width: 1080, height: feed ? 900 : 1000, perspective: 1600}}>
            {L.map(([m, x, y, w], i) => {
              const sp = spring({frame: f - (S4.marken[0] + 4 + i * 6), fps, config: {damping: 15, stiffness: 70, mass: 1.1}});
              const drift = Math.sin((f + i * 40) / 50) * 8;
              return <Img key={m} src={staticFile(`marke/m-${m}.png`)} style={{position: 'absolute', left: x * 1080, top: y * (feed ? 860 : 1000) + drift, width: w * k, transform: `translate3d(${(1 - sp) * (i % 2 ? 160 : -160) + out * 600}px, ${(1 - sp) * -80}px, ${(1 - sp) * -900}px) rotateY(${(1 - sp) * (i % 2 ? -40 : 40)}deg)`, opacity: clamp(sp * 1.6) * (1 - out), filter: 'drop-shadow(0 18px 24px rgba(40,22,8,.28)) drop-shadow(0 0 18px rgba(244,239,234,.75))'}} />;
            })}
          </div>
        );
      })()}
      <Info titel="Unsere Marken" info="KTM, i:SY, Velo de Ville, QiO, Gudereit, Van Raam, Victoria und Stevens: alles auf einer Seite." from={S4.marken[0] + 8} to={S4.marken[1] - 8} y={infoY} k={k} seed={23} />

      {/* Probefahrt-Formular (Seitenwechsel „Explosionszeichnung“) */}
      {termIn > 0 && (
        <AbsoluteFill style={{opacity: termIn}}>
          <div style={{position: 'absolute', left: (1080 - 1080 * 0.9 * k) / 2, top: feed ? 30 : top + 10, width: 1080 * 0.9 * k, height: 1000 * 0.9 * k, borderRadius: 30, overflow: 'hidden', boxShadow: '0 50px 120px rgba(40,22,8,.45)'}}>
            <Sequence from={S4.termin[0] - 10} durationInFrames={S4.termin[1] - S4.termin[0] + 16} layout="none">
              <OffthreadVideo src={staticFile('clips/explo.mp4')} startFrom={Math.round(3.1 * 30)} playbackRate={0.5} muted style={{position: 'absolute', top: 0, left: 0, width: 1080 * 0.9 * k, height: 1920 * 0.9 * k}} />
            </Sequence>
          </div>
        </AbsoluteFill>
      )}
      <Info titel="Termin in 30 Sekunden" info="Probefahrt oder Werkstatt: Wunschtag wählen und absenden." from={S4.termin[0] + 10} to={S4.termin[1] - 6} y={infoY} k={k} seed={22} />

      {/* === Finale === */}
      <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(244,239,234,0) ${feed ? 10 : 14}%, rgba(244,239,234,.8) 30%, rgba(244,239,234,.8) ${feed ? 80 : 70}%, rgba(244,239,234,0) ${feed ? 98 : 86}%)`, opacity: interpolate(f, [S4.ende[0] + 20, S4.ende[0] + 60], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
      <Assemble src="marke/logo.png" imgW={780 * k} imgH={780 * k * (837 / 1600)} cx={540} cy={feed ? 400 : top + 430}
        cols={logoTiles.cols} rows={logoTiles.rows} tiles={logoTiles.tiles as [number, number][]} from={{x: 540, y: H * 0.5, r: 900}} start={S4.ende[0] + 2} dur={70} seed={41} spreadToCamera={0.6} finalFade={14} />
      {f >= S4.ende[0] + 62 && (() => {
        const t = spring({frame: f - (S4.ende[0] + 66), fps, config: {damping: 18, stiffness: 70}});
        return (
          <div style={{position: 'absolute', left: 0, width: 1080, top: feed ? 680 : top + 760, textAlign: 'center', opacity: clamp(t * 1.5), transform: `translateY(${(1 - t) * 40}px)`}}>
            <div style={{fontFamily: 'Outfit', fontWeight: 800, fontSize: 80 * k, letterSpacing: '-0.02em', color: T.graphit}}>www.velo-center.de</div>
            <div style={{margin: '14px auto 0', height: 6, width: 600 * k * easeOut3((f - (S4.ende[0] + 76)) / 24), background: T.rot, borderRadius: 3}} />
          </div>
        );
      })()}
      <Type lines={[{t: 'Neue Homepage.', size: 70 * k}, {t: 'Jetzt live anschauen.', it: true, size: 70 * k, color: T.rot}]} x={0} align="center" W={1080} y={feed ? 850 : top + 930} size={70} inF={S4.ende[0] + 80} outF={DUR4 + 300} seed={19} lead={1.12} />

      {f >= S4.ende[0] + 100 && (() => {
        const ms = ['ktm', 'isy', 'vdv', 'qio', 'gudereit', 'vanraam', 'victoria', 'stevens'];
        return (
          <div style={{position: 'absolute', left: 60, width: 960, top: feed ? 1090 : top + 1130, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '22px 34px'}}>
            {ms.map((m, i) => {const sp = spring({frame: f - (S4.ende[0] + 100 + i * 4), fps, config: {damping: 16, stiffness: 90}}); return <Img key={m} src={staticFile(`marke/m-${m}.png`)} style={{height: (m === 'stevens' ? 26 : m === 'gudereit' ? 44 : 62) * k, opacity: clamp(sp * 1.5) * 0.9, transform: `translateY(${(1 - sp) * 30}px)`}} />;})}
          </div>
        );
      })()}

      <Grain />

      {/* ---- Ton ---- */}
      {bgm && <Audio src={staticFile('audio/v2/musik.wav')} volume={fr => 0.8 * interpolate(fr, [DUR4 - 30, DUR4], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} />}
      {ton && (
        <>
          <Audio src={staticFile('audio/laub-rascheln.wav')} loop volume={fr => 0.28 * interpolate(fr, [0, 20, DUR4 - 30, DUR4], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} />
          {kA.map((kk, i) => <Sequence key={'a' + i} from={ltA(kk) - 1}><Audio src={staticFile('audio/v2/tick.wav')} volume={0.6} /></Sequence>)}
          {kB.map((kk, i) => <Sequence key={'b' + i} from={ltB(kk) - 1}><Audio src={staticFile('audio/v2/tick.wav')} volume={0.6} /></Sequence>)}
          <Sequence from={TAKE_B - 14}><Audio src={staticFile('audio/wind-boe.wav')} volume={0.55} /></Sequence>
          <Sequence from={radStart}><Audio src={staticFile('audio/wind-boe.wav')} volume={0.7} /></Sequence>
          <Sequence from={S4.ende[0] - 4}><Audio src={staticFile('audio/wind-boe.wav')} volume={0.6} /></Sequence>
          <Sequence from={S4.termin[0] + 4}><Audio src={staticFile('audio/whoosh.wav')} volume={0.45} /></Sequence>
        </>
      )}
    </AbsoluteFill>
  );
};
