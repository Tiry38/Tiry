import React from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Assemble} from './Assemble';
import {LeafField} from './Leaves';
import {Phone} from './Phone';
import {Desk} from './Desk';
import {Type} from './Type';
import {CLIP, DUR, SC} from './schnitt';
import {Layout, T, clamp, easeIO, easeOut3} from './theme';
import logoTiles from './logo-tiles.json';

export type ReelProps = {feed: boolean; bgm: boolean; ton: boolean};

// ---------- Schriften der Live-Seite ----------
const useFonts = () => {
  const [h] = React.useState(() => delayRender('Schriften'));
  React.useEffect(() => {
    const a = new FontFace('Outfit', `url(${staticFile('marke/outfit-latin.woff2')})`, {weight: '300 900'});
    const b = new FontFace('Sora', `url(${staticFile('marke/sora-latin.woff2')})`, {weight: '300 700'});
    Promise.all([a.load(), b.load()]).then(([x, y]) => {document.fonts.add(x); document.fonts.add(y); continueRender(h);});
  }, [h]);
};

const fadeIO = (f: number, a: number, b: number, fi = 12, fo = 12) =>
  interpolate(f, [a - fi, a, b, b + fo], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

// ---------- Herbstallee (echte Aufnahme des Live-Hintergrunds der Seite) ----------
const Plate: React.FC<{L: Layout}> = ({L}) => {
  const f = useCurrentFrame();
  const phoneBlur = f >= SC.lager[0] && f < SC.signatur[1] ? 3 : f >= SC.drei[0] && f < SC.treffen[1] ? 3 : 0;
  const v = (src: string, from: number, dur: number, start: number, rate: number) => (
    <Sequence from={from} durationInFrames={dur} layout="none">
      <OffthreadVideo src={staticFile(src)} startFrom={Math.round(start * 30)} playbackRate={rate} muted style={{position: 'absolute', width: L.W, height: 1920, top: (L.H - 1920) / 2, objectFit: 'cover'}} />
    </Sequence>
  );
  return (
    <AbsoluteFill style={{filter: phoneBlur ? `blur(${phoneBlur}px) saturate(1.05)` : 'saturate(1.05)', transform: `scale(${1.02 + f * 0.00004})`}}>
      {v('clips/allee.mp4', 0, SC.reagiert[0] + 12, 0, 0.52)}
      {v('clips/allee-nass.mp4', SC.reagiert[1] - 12, SC.ende[0] - SC.reagiert[1] + 24, 5.0, 0.3)}
      {v('clips/allee-nass.mp4', SC.ende[0], DUR - SC.ende[0], 6.4, 0.25)}
    </AbsoluteFill>
  );
};

// ---------- Live-Punkt im Stil der Seite ----------
const LiveDot: React.FC<{x: number; y: number; size: number; from: number; to: number}> = ({x, y, size, from, to}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sp = spring({frame: f - from, fps, config: {damping: 11, stiffness: 120}});
  const o = fadeIO(f, from, to, 1, 10);
  const pulse = ((f - from) % 45) / 45;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: size, height: size, opacity: o, transform: `scale(${sp})`}}>
      <div style={{position: 'absolute', inset: -size * 0.9 * pulse, borderRadius: '50%', border: `${Math.max(2, size * 0.08)}px solid ${T.rot}`, opacity: 1 - pulse}} />
      <div style={{position: 'absolute', inset: 0, borderRadius: '50%', background: T.rot, boxShadow: `0 ${size * 0.25}px ${size * 0.6}px rgba(120,10,20,.35)`}} />
    </div>
  );
};

// ---------- Mauszeiger (nachgezeichnet nach der echten Aufnahme-Bahn) ----------
const Cursor: React.FC<{x: number; y: number; o: number}> = ({x, y, o}) => (
  <svg width={46} height={60} viewBox="0 0 23 30" style={{position: 'absolute', left: x - 3, top: y - 2, opacity: o, filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.35))'}}>
    <path d="M2 2 L2 24 L8 18.5 L12.5 28 L16 26.4 L11.6 17 L19.5 17 Z" fill={T.graphit} stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" />
  </svg>
);

const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return <Img src={staticFile(`grain/g${f % 6}.png`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.07, mixBlendMode: 'overlay'}} />;
};

// ---------- Ganzes Bild: Aufnahme der Live-Seite als Raum ----------
const FullPage: React.FC<{L: Layout; src: string; from: number; to: number; segs: {at: number; start: number; rate: number}[]; scale?: (f: number) => number; dy?: number; radius?: number; cropH?: number; top?: number}> = ({L, src, from, to, segs, scale = () => 1, dy = 0, radius = 0, cropH = 1920, top}) => {
  const f = useCurrentFrame();
  const o = fadeIO(f, from, to, 6, 10);
  if (o <= 0) return null;
  const sc = scale(f);
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', left: (L.W - 1080 * sc) / 2, top: top ?? (L.H - 1920 * sc) / 2 + dy, width: 1080 * sc, height: cropH * sc, borderRadius: radius, overflow: 'hidden', boxShadow: radius ? '0 50px 120px rgba(40,22,8,.45)' : undefined}}>
        {segs.map((sg, i) => {
          const end = i + 1 < segs.length ? segs[i + 1].at : to + 12;
          return (
            <Sequence key={i} from={sg.at - (i === 0 ? 14 : 0)} durationInFrames={end - sg.at + (i === 0 ? 14 : 0)} layout="none">
              <OffthreadVideo src={staticFile(src)} startFrom={Math.max(0, Math.round((sg.start - (i === 0 ? 14 / 30 * sg.rate : 0)) * 30))} playbackRate={sg.rate} muted style={{position: 'absolute', top: 0, left: 0, width: 1080 * sc, height: 1920 * sc}} />
            </Sequence>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const Reel: React.FC<ReelProps> = ({feed, bgm, ton}) => {
  useFonts();
  const f = useCurrentFrame();
  const {fps, height} = useVideoConfig();
  const L: Layout = feed ? {W: 1080, H: height, top: 70, bottom: 70, feed} : {W: 1080, H: height, top: 250, bottom: 340, feed};
  const k = feed ? 0.8 : 1; // Größenfaktor für 4:5
  const cy = (L.top + (L.H - L.bottom)) / 2; // Mitte der sicheren Zone

  // ---- Handy-Bühne (Lager, Dreirad, Treffen) ----
  const pw = 360 * k;
  const phX = L.W - pw - (feed ? 40 : 30);
  const phY = feed ? 660 : L.top + 700;
  const phoneIn1 = spring({frame: f - (SC.lager[0] - 8), fps, config: {damping: 16, stiffness: 60, mass: 1.2}});
  const phoneOut1 = easeIO((f - (SC.bald[0] - 10)) / 26);
  const phoneIn2 = spring({frame: f - (SC.drei[0] - 10), fps, config: {damping: 16, stiffness: 60, mass: 1.2}});
  const phoneOut2 = easeIO((f - (SC.explo[0] - 8)) / 20);
  const inPhone1 = f >= SC.lager[0] - 12 && f < SC.bald[0] + 20;
  const inPhone2 = f >= SC.drei[0] - 14 && f < SC.explo[0] + 14;

  // Zoom auf die Angebotskarte (–800 €) am Ende der Lager-Szene
  const zoomLager = (fr: number) => {const t = easeIO((fr - 196) / 46); return {s: 1 + 1.25 * t, ox: 0.416, oy: 0.5};};
  // Desktop-Fläche (Hauptbühne)
  const dkW = feed ? 960 : 1010, dkX = (L.W - dkW) / 2, dkY = feed ? 470 : L.top + 560;

  // ---- Signatur: Showroom → Laub → Lagerkarte ----
  const showW = 1060 * k, showH = showW * (1120 / 1360);
  const showX = (L.W - showW) / 2, showY = feed ? 330 : L.top + 360;
  const morphF = SC.bald[0] + Math.round(CLIP.morphAt * 30); // echte Laub-Verwandlung der Seite beginnt
  const cardW = 540 * k, cardH = cardW * (826 / 610);
  const cardCx = L.W / 2 + (feed ? 170 : 0), cardCy = feed ? 760 : L.top + 760;
  const asmStart = morphF + 36, asmDur = 84;
  const cardFloat = clamp((f - (asmStart + asmDur)) / 40);

  // Maus-Bahn aus der Aufnahme (Allee ohne Seiteninhalt, gleiche Live-Szene)
  const [mausData, setMaus] = React.useState<number[][] | null>(null);
  const [hM] = React.useState(() => delayRender('Maus'));
  React.useEffect(() => {fetch(staticFile('clips/allee-maus.json')).then(r => r.json()).then(d => {setMaus(d); continueRender(hM);});}, [hM]);
  const MAUS_START = 0.2;
  const mi = mausData ? Math.min(mausData.length - 1, Math.max(0, Math.round((MAUS_START + (f - SC.reagiert[0]) / 30) * 30))) : 0;
  const mp = mausData ? mausData[mi] : [540, 1000];
  const mausOff = (L.H - 1920) / 2;
  
  const exploScale = (fr: number) => (feed ? 0.8 : 0.9) + 0.012 * easeIO((fr - SC.explo[0]) / 90);

  return (
    <AbsoluteFill style={{background: T.papier, overflow: 'hidden'}}>
      <Plate L={L} />
      {/* warme Lichtstimmung + Vignette */}
      <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 38%, rgba(255,236,200,0) 55%, rgba(40,20,6,.28) 100%)'}} />
      <LeafField W={L.W} H={L.H} count={feed ? 34 : 44} seed={11} gusts={[morphF + 18, SC.ende[0] + 6]} />

      {/* 1 · Hook */}
      <Type lines={[{t: 'Was steht', size: 158 * k}, {t: 'gerade wirklich', it: true, size: 118 * k}, {t: 'im Laden?', size: 158 * k, color: T.rot}]} x={64} y={L.top + (feed ? 230 : 330)} size={150} inF={4} outF={82} seed={3} lead={0.98} />

      {/* 2 · Live-Bestand */}
      <Type lines={[{t: 'Live.', size: 220 * k}]} x={60} y={feed ? 70 : L.top + 20} size={220} inF={SC.lager[0] + 6} outF={SC.lager[1] - 14} seed={5} block />
      <LiveDot x={60 + 520 * k} y={(feed ? 70 : L.top + 20) + 98 * k} size={40 * k} from={SC.lager[0] + 26} to={SC.lager[1] - 6} />
      <Type lines={[{t: 'Mit Preis.', it: true, size: 112 * k, color: T.wein}, {t: 'Mit Angebot.', it: true, size: 112 * k, color: T.rot}]} x={64} y={(feed ? 70 : L.top + 20) + 205 * k} size={112} inF={SC.lager[0] + 40} outF={SC.lager[1] - 10} seed={6} lead={0.98} />
      <Type lines={[{t: 'auf velo-center.de', size: 58 * k}]} x={68} y={(feed ? 70 : L.top + 20) + 430 * k} size={58} inF={SC.lager[0] + 70} outF={SC.lager[1] - 10} seed={7} />

      {inPhone1 && (
        <Desk x={dkX + (1 - phoneIn1) * 900 + phoneOut1 * 1100} y={dkY + (1 - phoneIn1) * 200} w={dkW}
          rotY={fr => -18 + 12 * easeIO((fr - SC.lager[0]) / 160) - phoneOut1 * 25} rotX={() => 4} lift={fr => 10 + 8 * Math.sin(fr / 45)}
          screens={[{src: 'clips/lager-desktop.mp4', from: SC.lager[0] - 12, to: SC.bald[0] + 20, startFrom: 0.5, zoom: zoomLager}]} />
      )}

      {/* 3 + 4 · Kommt bald → Signatur-Moment */}
      {f >= SC.bald[0] - 16 && f < asmStart + 40 && (
        <div style={{position: 'absolute', left: showX, top: showY, width: showW, height: showH, opacity: fadeIO(f, SC.bald[0] + 4, asmStart + 8, 12, 26), WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 7%, #000 86%, transparent 100%)', maskImage: 'linear-gradient(90deg, transparent 0%, #000 7%, #000 86%, transparent 100%)', transform: `scale(${1 + 0.05 * easeIO((f - SC.bald[0]) / 140)})`}}>
          <Sequence from={SC.bald[0] - 16} durationInFrames={asmStart + 56 - SC.bald[0]} layout="none">
            <div style={{position: 'absolute', inset: 0, WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 18%, #000 93.5%, transparent 98.5%)', maskImage: 'linear-gradient(180deg, transparent 0%, #000 18%, #000 93.5%, transparent 98.5%)'}}><OffthreadVideo src={staticFile('clips/showroom.mp4')} startFrom={Math.max(0, Math.round((CLIP.showroomA - 16 / 30) * 30))} muted style={{width: '100%', height: '100%'}} /></div>
          </Sequence>
        </div>
      )}
      <Type lines={[{t: 'Und was schon', size: 120 * k}, {t: 'unterwegs ist.', it: true, size: 132 * k, color: '#B4530A'}]} x={64} y={feed ? 70 : L.top + 30} size={120} inF={SC.bald[0] + 6} outF={morphF - 4} seed={8} />

      <Assemble src="clips/karte-800-desktop.png" imgW={cardW} imgH={cardH} cx={cardCx} cy={cardCy + Math.sin(f / 30) * 6 * cardFloat}
        cols={10} rows={14} from={{x: L.W / 2, y: showY + showH * 0.45, r: 260 * k}} start={asmStart} dur={asmDur} seed={21} hideAt={SC.signatur[1] - 10} />
      {/* Antippen-Ring auf der Karte */}
      {f > asmStart + asmDur + 26 && f < SC.signatur[1] && (() => {
        const t = (f - (asmStart + asmDur + 26)) / 22;
        return <div style={{position: 'absolute', left: cardCx + cardW * 0.18 - 40, top: cardCy - cardH * 0.12 - 40, width: 80, height: 80, borderRadius: '50%', border: `4px solid ${T.rot}`, transform: `scale(${0.4 + 1.4 * easeOut3(t)})`, opacity: clamp(1 - t)}} />;
      })()}
      <Type lines={[{t: 'Antippen.', size: 112 * k}, {t: 'Reservieren.', size: 112 * k}, {t: 'Probe fahren.', it: true, size: 112 * k, color: T.rot}]} x={feed ? 60 : 64} y={feed ? 120 : L.top + 6} size={112} inF={asmStart + 40} outF={SC.signatur[1] - 6} seed={9} lead={0.92} />

      {/* 5 · Die Seite reagiert: erst die Allee allein mit Maus (Wind, Parallaxe, Schärfe), dann die Seite – Scrollen macht die Straße nass */}
      {f >= SC.reagiert[0] - 14 && f < SC.reagiert[0] + 110 && (
        <AbsoluteFill style={{opacity: fadeIO(f, SC.reagiert[0], SC.reagiert[0] + 96, 14, 14)}}>
          <Sequence from={SC.reagiert[0] - 14} durationInFrames={130} layout="none">
            <OffthreadVideo src={staticFile('clips/allee-maus.mp4')} startFrom={0} muted style={{position: 'absolute', width: L.W, height: 1920, top: mausOff, objectFit: 'cover'}} />
          </Sequence>
          <Cursor x={mp[0]} y={mp[1] + mausOff} o={fadeIO(f, SC.reagiert[0] + 2, SC.reagiert[0] + 92, 6, 8)} />
        </AbsoluteFill>
      )}
      {f >= SC.reagiert[0] + 82 && f < SC.reagiert[1] + 14 && (() => {
        const st = (f - (SC.reagiert[0] + 96)) / (SC.reagiert[1] - SC.reagiert[0] - 96);
        return (
          <AbsoluteFill style={{opacity: fadeIO(f, SC.reagiert[0] + 96, SC.reagiert[1], 14, 14)}}>
            <Sequence from={SC.reagiert[0] + 90} durationInFrames={104} layout="none">
              <OffthreadVideo src={staticFile('clips/allee-nass.mp4')} startFrom={15} playbackRate={1.0} muted style={{position: 'absolute', width: L.W, height: 1920, top: mausOff, objectFit: 'cover'}} />
            </Sequence>
          </AbsoluteFill>
        );
      })()}
      <Type lines={[{t: 'Bewegst du', size: 124 * k}, {t: 'die Maus, weht', size: 112 * k, it: true}, {t: 'das Laub.', size: 112 * k, it: true}]} x={64} y={feed ? 70 : L.top + 10} size={120} inF={SC.reagiert[0] + 10} outF={SC.reagiert[0] + 84} seed={12} light={false} lead={0.95} />
      <Type lines={[{t: 'Scrollst du,', size: 118 * k}, {t: 'wird die Straße nass.', size: 86 * k, it: true, color: '#FFF1DC'}]} x={64} y={L.H - L.bottom - (feed ? 230 : 280)} size={118} inF={SC.reagiert[0] + 96} outF={SC.reagiert[1] - 6} seed={13} light />

      {/* 6 + 7 · E-Dreiräder, i:SY-Treffen */}
      {inPhone2 && (
        <Desk x={dkX + (1 - phoneIn2) * 900} y={(feed ? 440 : L.top + 430) - phoneOut2 * 900} w={dkW} opacity={1 - phoneOut2}
          rotY={fr => 14 - 10 * easeIO((fr - SC.drei[0]) / 170)} rotX={() => 4 + phoneOut2 * 30} lift={fr => 10 + 8 * Math.sin(fr / 45)} reflect={false}
          screens={[
            {src: 'clips/dreirad-desktop.mp4', from: SC.drei[0] - 14, to: SC.treffen[0] + 4, startFrom: 0.6, rate: 1.3},
            {src: 'clips/treffen-desktop.mp4', from: SC.treffen[0] - 4, to: SC.explo[0] + 14, startFrom: 0.8, rate: 1.3},
          ]} />
      )}
      {inPhone2 && (
        <Phone x={phX + (1 - phoneIn2) * 520} y={phY + (1 - phoneIn2) * 340 - phoneOut2 * 900} w={pw}
          opacity={1 - phoneOut2}
          rotY={fr => -22 + 10 * easeIO((fr - SC.drei[0]) / 170)} rotX={() => 5 + phoneOut2 * 30} lift={fr => 14 + 10 * Math.sin(fr / 40)}
          screens={[
            {src: 'clips/dreirad-handy.mp4', from: SC.drei[0] - 14, to: SC.treffen[0] + 4, startFrom: 0.5, rate: 1.4},
            {src: 'clips/treffen-handy.mp4', from: SC.treffen[0] - 4, to: SC.explo[0] + 14, startFrom: 0.9, rate: 1.3},
          ]} />
      )}
      {f > SC.treffen[0] - 10 && f < SC.treffen[0] + 20 && <LeafField W={L.W} H={L.H} count={10} seed={31} near gusts={[SC.treffen[0] - 6]} speed={1.4} />}
      <Type lines={[{t: 'Kippt beim', size: 118 * k}, {t: 'Anhalten nicht.', it: true, size: 104 * k}, {t: 'Probe fahren?', size: 72 * k, dx: 4, color: T.rot}]} x={60} y={feed ? 70 : L.top + 14} size={118} inF={SC.drei[0] + 2} outF={SC.drei[1] - 4} seed={14} lead={0.98} />
      <Type lines={[{t: 'Warst du', size: 140 * k}, {t: 'dabei?', size: 140 * k}, {t: 'Such dich.', it: true, size: 120 * k, color: T.rot}]} x={60} y={feed ? 70 : L.top + 14} size={140} inF={SC.treffen[0] + 2} outF={SC.treffen[1] - 4} seed={15} lead={0.93} />

      {/* 8 · Explosionszeichnung → Termin mit Probefahrt */}
      <FullPage L={L} src="clips/explo.mp4" from={SC.explo[0]} to={SC.explo[1]} segs={[{at: SC.explo[0], start: 0.8, rate: 1}, {at: SC.explo[0] + 6, start: 31 / 30, rate: 1}]} scale={exploScale} radius={34} cropH={feed ? 940 : 1020} top={feed ? 30 : L.top + 10} />
      <Type lines={[{t: 'Probefahrt?', size: 112 * k}, {t: 'Schon ausgewählt.', it: true, size: 84 * k, color: '#FFF1DC'}]} x={64} y={feed ? 1010 : L.top + 1000} size={112} inF={SC.explo[0] + 18} outF={SC.explo[1] - 2} seed={17} light />

      {/* 9 · Abschluss: Laub → Logo (heller Grund für Lesbarkeit) */}
      <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(244,239,234,0) ${feed ? 12 : 14}%, rgba(244,239,234,.78) ${feed ? 30 : 30}%, rgba(244,239,234,.78) ${feed ? 80 : 68}%, rgba(244,239,234,0) ${feed ? 98 : 84}%)`, opacity: interpolate(f, [SC.ende[0] + 30, SC.ende[0] + 70], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
      <Assemble src="marke/logo.png" imgW={780 * k} imgH={780 * k * (837 / 1600)} cx={L.W / 2} cy={feed ? 430 : L.top + 430}
        cols={logoTiles.cols} rows={logoTiles.rows} tiles={logoTiles.tiles as [number, number][]} from={{x: L.W / 2, y: L.H * 0.5, r: 900}} start={SC.ende[0] + 4} dur={78} seed={41} spreadToCamera={0.6} finalFade={14} />
      {f >= SC.ende[0] + 70 && (() => {
        const t = spring({frame: f - (SC.ende[0] + 74), fps, config: {damping: 18, stiffness: 70}});
        const y0 = feed ? 720 : L.top + 760;
        return (
          <div style={{position: 'absolute', left: 0, width: L.W, top: y0, textAlign: 'center', opacity: clamp(t * 1.5), transform: `translateY(${(1 - t) * 40}px)`}}>
            <div style={{fontFamily: 'Outfit', fontWeight: 800, fontSize: 76 * k, letterSpacing: '-0.02em', color: T.graphit}}>www.velo-center.de</div>
            <div style={{margin: '14px auto 0', height: 6, width: 560 * k * easeOut3((f - (SC.ende[0] + 84)) / 24), background: T.rot, borderRadius: 3}} />
          </div>
        );
      })()}
      <Type lines={[{t: 'Jetzt live nachsehen –', size: 66 * k}, {t: 'und Probefahrt sichern.', it: true, size: 66 * k, color: T.rot}]} x={0} align="center" W={L.W} y={feed ? 880 : L.top + 930} size={66} inF={SC.ende[0] + 82} outF={DUR + 200} seed={19} lead={1.12} />

      <Grain />

      {/* ---- Ton ---- */}
      {bgm && <Audio src={staticFile('audio/musik.wav')} volume={fr => 0.62 * interpolate(fr, [DUR - 24, DUR], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} />}
      {ton && (
        <>
          <Audio src={staticFile('audio/laub-rascheln.wav')} loop volume={fr => 0.42 * interpolate(fr, [0, 20, DUR - 30, DUR], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} />
          <Sequence from={morphF + 4}><Audio src={staticFile('audio/wind-boe.wav')} volume={0.9} /></Sequence>
          <Sequence from={asmStart + asmDur - 14}><Audio src={staticFile('audio/glitzer.wav')} volume={0.55} /></Sequence>
          <Sequence from={asmStart + asmDur + 26}><Audio src={staticFile('audio/klick.wav')} volume={0.7} /></Sequence>
          <Sequence from={SC.reagiert[0] - 16}><Audio src={staticFile('audio/whoosh.wav')} volume={0.6} /></Sequence>
          <Sequence from={SC.treffen[0] - 14}><Audio src={staticFile('audio/whoosh.wav')} volume={0.4} /></Sequence>
          <Sequence from={SC.explo[0] + 6}><Audio src={staticFile('audio/klick.wav')} volume={0.7} /></Sequence>
          <Sequence from={SC.explo[0] + 8}><Audio src={staticFile('audio/whoosh.wav')} volume={0.55} /></Sequence>
          <Sequence from={SC.ende[0] - 6}><Audio src={staticFile('audio/wind-boe.wav')} volume={0.75} /></Sequence>
          <Sequence from={SC.ende[0] + 70}><Audio src={staticFile('audio/glitzer.wav')} volume={0.45} /></Sequence>
          <Sequence from={SC.ende[0] + 96}><Audio src={staticFile('audio/freilauf.wav')} volume={0.7} /></Sequence>
        </>
      )}
    </AbsoluteFill>
  );
};
