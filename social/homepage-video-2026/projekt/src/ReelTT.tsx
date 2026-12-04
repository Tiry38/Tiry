import React from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Assemble} from './Assemble';
import {LeafField, LeafShadows} from './Leaves';
import {Type} from './Type';
import {T, clamp, easeIO, easeOut3} from './theme';
import {SPRACHE} from './sprache';
import {B, Grain, Info, camAt, fadeIO, useFonts} from './ReelV4';
import type {Cam} from './ReelV4';
import logoTiles from './logo-tiles.json';

// ===== TikTok-Fassung (Tiry 04.12.2026): 65 s, Handy-Aufnahmen der Live-Seite, Hook in 2,5 s =====
// Musik = musik-tt.wav (v2 ab 7,5 s): Bääm 1 bei 2,5 s, Akzent 20 s, ruhig ab 35 s, bewegt ab 45 s, Riser 52,5 s, Bääm 3 bei 55 s.
export const DUR_TT = 1950;
const sec = (s: number) => Math.round(s * 30);
export const TT = {
  hook: [0, B(1)], home: [B(1), sec(9)], lager: [sec(9), sec(27)], finder: [sec(27), sec(35)], isy: [sec(35), sec(40)],
  drei: [sec(40), sec(45)], winter: [sec(45), sec(52.5)], marken: [sec(52.5), sec(55)], ende: [sec(55), DUR_TT],
} as const;

type Tap = {t: number; x: number; y: number; klick: boolean};
type Shot = {key: string; src: string; from: number; to: number; start: number; rate?: number; cam: Cam[]};

// Bildschirm-Geometrie (Aufnahme 1080×1812 = iPhone 15 bei 2,75×)
const PW = 820, BZ = 22, SW = PW - 2 * BZ, SH = SW * (1812 / 1080), PH = SH + 2 * BZ;
const PX = (1080 - PW) / 2, PY = 440;

const SHOTS: Shot[] = [
  {key: 'home', src: 'clips/tt-home.mp4', from: TT.home[0], to: TT.home[1], start: 0.2, cam: [
    {t: 0, s: 1.0, fx: 0.5, fy: 0.3}, {t: 2.6, s: 1.0, fx: 0.5, fy: 0.3}, {t: 4.8, s: 1.32, fx: 0.72, fy: 0.42}, {t: 6.7, s: 1.32, fx: 0.72, fy: 0.42}]},
  {key: 'lager', src: 'clips/tt-lager.mp4', from: TT.lager[0], to: TT.lager[1], start: 0.6, cam: [
    {t: 0.6, s: 1.0, fx: 0.5, fy: 0.3}, {t: 2.4, s: 1.0, fx: 0.5, fy: 0.3}, {t: 2.9, s: 1.38, fx: 0.5, fy: 0.42}, {t: 5.0, s: 1.38, fx: 0.5, fy: 0.5},
    {t: 6.0, s: 1.0, fx: 0.5, fy: 0.4}, {t: 8.8, s: 1.18, fx: 0.5, fy: 0.36}, {t: 10.6, s: 1.0, fx: 0.5, fy: 0.4}, {t: 11.0, s: 1.3, fx: 0.5, fy: 0.5},
    {t: 15.0, s: 1.3, fx: 0.5, fy: 0.55}, {t: 16.0, s: 1.15, fx: 0.5, fy: 0.5}, {t: 18.6, s: 1.15, fx: 0.5, fy: 0.5}]},
  {key: 'finder', src: 'clips/tt-finder.mp4', from: TT.finder[0], to: TT.finder[1], start: 1.4, cam: [
    {t: 1.4, s: 1.0, fx: 0.5, fy: 0.4}, {t: 2.3, s: 1.22, fx: 0.5, fy: 0.42}, {t: 9.4, s: 1.22, fx: 0.5, fy: 0.42}]},
  {key: 'isy', src: 'clips/tt-isy.mp4', from: TT.isy[0], to: TT.isy[1], start: 0.4, cam: [
    {t: 0.4, s: 1.0, fx: 0.5, fy: 0.35}, {t: 5.6, s: 1.12, fx: 0.5, fy: 0.45}]},
  {key: 'drei', src: 'clips/tt-drei.mp4', from: TT.drei[0], to: TT.drei[1], start: 0.8, cam: [
    {t: 0.8, s: 1.12, fx: 0.5, fy: 0.3}, {t: 5.8, s: 1.0, fx: 0.5, fy: 0.45}]},
  {key: 'home', src: 'clips/tt-home.mp4', from: TT.winter[0], to: TT.winter[1], start: 6.4, rate: 0.75, cam: [
    {t: 6.4, s: 1.0, fx: 0.5, fy: 0.45}, {t: 9.0, s: 1.0, fx: 0.5, fy: 0.45}, {t: 10.2, s: 1.38, fx: 0.5, fy: 0.46}, {t: 12, s: 1.42, fx: 0.5, fy: 0.46}]},
];

// Handy mit echter Aufnahme. Kamera (s, fx, fy) zoomt in den Bildschirm; Tipp-Kreise sitzen im Bild und zoomen mit.
const Handy: React.FC<{taps: Record<string, Tap[]>; enter: number; exit: number}> = ({taps, enter, exit}) => {
  const f = useCurrentFrame();
  const sh = SHOTS.find(s => f >= s.from - 1 && f < s.to + 1);
  const rot = Math.sin(f / 70) * 2.2;
  return (
    <div style={{position: 'absolute', left: PX, top: PY + (1 - enter) * 1500 + exit * 1500, width: PW, height: PH, perspective: 2600, opacity: clamp(enter * 3)}}>
      <div style={{position: 'absolute', left: PW * 0.08, top: PH * 0.985, width: PW * 0.84, height: 60, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(40,22,8,.5), rgba(40,22,8,0))', filter: 'blur(12px)'}} />
      <div style={{position: 'absolute', inset: 0, transform: `rotateY(${rot - 14 * (1 - enter) + exit * 20}deg) rotateX(${3 + 22 * (1 - enter)}deg) rotateZ(${(1 - enter) * -6}deg)`, transformStyle: 'preserve-3d'}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: 92, background: `linear-gradient(${120 + rot * 3}deg, #3a3e48 0%, ${T.graphit} 38%, #0d0f13 100%)`, boxShadow: '0 60px 120px rgba(45,25,8,.42), inset 0 0 0 2px rgba(255,255,255,.09)'}} />
        <div style={{position: 'absolute', left: BZ, top: BZ, width: SW, height: SH, borderRadius: 72, overflow: 'hidden', background: T.papier}}>
          {SHOTS.map((s, i) => {
            if (f < s.from - 1 || f >= s.to + 1) return null;
            const t = s.start + ((f - s.from) / 30) * (s.rate ?? 1);
            const c0 = camAt(s.cam, t); const c = {...c0, s: 1 + (c0.s - 1) * 0.4};
            const tp = (taps[s.key] || []).map(k => ({...k, d: (t - k.t) / 0.55})).filter(k => k.d >= -0.35 && k.d < 1);
            return (
              <div key={i} style={{position: 'absolute', inset: 0, transform: `scale(${c.s})`, transformOrigin: `${c.fx * 100}% ${c.fy * 100}%`}}>
                <Sequence from={s.from - 1} durationInFrames={s.to - s.from + 2} layout="none">
                  <OffthreadVideo src={staticFile(s.src)} startFrom={Math.max(0, Math.round((s.start - (1 / 30) * (s.rate ?? 1)) * 30))} playbackRate={s.rate ?? 1} muted style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top'}} />
                </Sequence>
                {tp.map((k, j) => {
                  const x = (k.x * 2.75 / 1080) * SW, y = (k.y * 2.75 / 1812) * SH;
                  const pre = clamp((k.d + 0.35) / 0.35), d = clamp(k.d);
                  return (
                    <div key={j} style={{position: 'absolute', left: x, top: y}}>
                      <div style={{position: 'absolute', left: -34, top: -34, width: 68, height: 68, borderRadius: '50%', background: 'rgba(27,30,37,.30)', border: '3px solid rgba(255,255,255,.9)', boxShadow: '0 6px 18px rgba(0,0,0,.3)', transform: `scale(${0.6 + 0.4 * pre - 0.25 * Math.sin(Math.PI * d)})`, opacity: pre * (1 - clamp((d - 0.55) / 0.45))}} />
                      <div style={{position: 'absolute', left: -34, top: -34, width: 68, height: 68, borderRadius: '50%', border: `4px solid ${T.rot}`, transform: `scale(${1 + 1.6 * d})`, opacity: k.d > 0 ? 1 - d : 0}} />
                    </div>
                  );
                })}
              </div>
            );
          })}
          {sh && f - sh.from < 8 && sh.from > TT.home[0] && <AbsoluteFill style={{background: T.papier, opacity: 1 - (f - sh.from) / 8}} />}
          <LeafShadows w={SW} h={SH} seed={77} strength={0.04} />
          <div style={{position: 'absolute', inset: 0, background: `linear-gradient(105deg, rgba(255,255,255,0) ${30 + rot * 3}%, rgba(255,255,255,.10) ${40 + rot * 3}%, rgba(255,255,255,0) ${52 + rot * 3}%)`}} />
        </div>
        <div style={{position: 'absolute', left: PW / 2 - 92, top: BZ + 18, width: 184, height: 52, borderRadius: 99, background: '#05060a'}} />
      </div>
    </div>
  );
};

const Plate: React.FC<{H: number}> = ({H}) => {
  const seg = (src: string, from: number, dur: number, rate: number) => (
    <Sequence from={from} durationInFrames={dur} layout="none">
      <OffthreadVideo src={staticFile(src)} startFrom={0} playbackRate={rate} muted style={{position: 'absolute', width: 1080, height: 1920, top: (H - 1920) / 2, objectFit: 'cover'}} />
    </Sequence>
  );
  return (
    <AbsoluteFill style={{filter: 'saturate(1.05)'}}>
      {seg('clips/allee.mp4', 0, 612, 0.48)}
      {seg('clips/allee-maus.mp4', 600, 612, 0.3)}
      {seg('clips/allee-nass.mp4', 1200, 760, 0.26)}
    </AbsoluteFill>
  );
};

// Musik unter der Stimme absenken (weich, 6 Bilder rein/raus)
const duck = (fr: number) => {
  let d = 0;
  for (const s of SPRACHE) {
    const a = s.from - 6, b = s.from + s.len + 4;
    if (fr > a - 6 && fr < b + 8) d = Math.max(d, interpolate(fr, [a - 6, a, b, b + 8], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  }
  return d;
};
export const ReelTT: React.FC<{bgm: boolean; ton: boolean; spr?: boolean}> = ({bgm, ton, spr = false}) => {
  useFonts();
  const f = useCurrentFrame();
  const {fps, height: H} = useVideoConfig();
  const [taps, setTaps] = React.useState<Record<string, Tap[]>>({});
  const [h] = React.useState(() => delayRender('Tipps'));
  React.useEffect(() => {
    const ks = ['home', 'lager', 'finder', 'isy', 'drei'];
    Promise.all(ks.map(k => fetch(staticFile(`clips/tt-${k}-tipp.json`)).then(r => r.json()).then(d => d.ev as Tap[]).catch(() => [] as Tap[])))
      .then(a => {const o: Record<string, Tap[]> = {}; ks.forEach((k, i) => (o[k] = a[i])); setTaps(o); continueRender(h);});
  }, [h]);

  const IY = 214; // Überbegriff oben (unter der TikTok-Kopfleiste)
  const enter = spring({frame: f - (TT.home[0] - 4), fps, config: {damping: 16, stiffness: 52, mass: 1.25}});
  const exit = easeIO((f - (TT.marken[0] + 6)) / 26);
  const lt = (s: number) => TT.lager[0] + Math.round((s - 0.6) * 30); // Sekunde der Lager-Aufnahme → Bild
  const klickTon: number[] = [];
  SHOTS.forEach(s => (taps[s.key] || []).filter(k => k.klick).forEach(k => {
    const fr = s.from + Math.round(((k.t - s.start) / (s.rate ?? 1)) * 30);
    if (fr >= s.from && fr < s.to) klickTon.push(fr);
  }));

  return (
    <AbsoluteFill style={{background: T.papier, overflow: 'hidden'}}>
      <Plate H={H} />
      <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 45%, rgba(255,236,200,0) 52%, rgba(40,20,6,.34) 100%)'}} />
      {/* dunkler Schleier oben für die Überbegriffe (kein Kasten) */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(20,12,6,.50) 0%, rgba(20,12,6,.34) 20%, rgba(20,12,6,0) 30%)', opacity: fadeIO(f, TT.home[0] + 6, TT.marken[0] + 10, 14, 20)}} />
      <LeafField W={1080} H={H} count={36} seed={11} gusts={[B(1) - 4, sec(20) - 6, TT.ende[0] - 6]} />

      {/* === Hook 0–2,5 s: Ansage riesig, Bääm reißt sie weg === */}
      <Type lines={[{t: 'Unsere', size: 150}, {t: 'neue', size: 150}, {t: 'Homepage', it: true, size: 176, color: T.rot}, {t: 'ist da.', it: true, size: 150, color: T.rot}]}
        x={56} y={360} size={150} inF={0} outF={B(1) - 6} seed={3} lead={0.98} block />
      {f < B(1) + 4 && <AbsoluteFill style={{background: '#fff', opacity: interpolate(f, [B(1) - 2, B(1), B(1) + 5], [0, 0.55, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />}

      {/* === Handy mit der Live-Seite === */}
      {f >= TT.home[0] - 8 && f < TT.marken[0] + 40 && <Handy taps={taps} enter={enter} exit={exit} />}

      <Info titel="www.velo-center.de" info="Vorher sehen, was wirklich im Laden steht." from={TT.home[0] + 2} to={TT.home[1] - 8} y={IY} k={1} seed={6} />
      <Info titel="Auf Lager. Live." info="Jedes Rad, das gerade bei uns in Wörth steht." from={TT.lager[0] + 2} to={lt(2.6)} y={IY} k={1} seed={10} />
      <Info titel="Dein Rahmen." info="Tiefeinsteiger antippen, nur was sofort da ist." from={lt(2.8)} to={lt(5.6)} y={IY} k={1} seed={11} />
      <Info titel="Preis sofort sichtbar." info="Mit UVP, Aktionspreis und allen Farben." from={lt(5.8)} to={lt(10.4)} y={IY} k={1} seed={12} />
      <Info titel="Alle Daten. Ehrlich." info="Motor, Akku, Rahmenhöhe – und wo das Rad steht." from={lt(10.6)} to={lt(14.8)} y={IY} k={1} seed={13} />
      <Info titel="Probe fahren." info="Per WhatsApp anfragen, direkt beim Rad." from={lt(15.0)} to={TT.lager[1] - 8} y={IY} k={1} seed={14} />
      <Info titel="Unsicher?" info="5 Fragen. Der E-Bike-Finder zeigt, was passt." from={TT.finder[0] + 2} to={TT.finder[1] - 8} y={IY} k={1} seed={15} />
      <Info titel="i:SY testen." info="2 Tage Probefahrt übers Wochenende." from={TT.isy[0] + 2} to={TT.isy[1] - 8} y={IY} k={1} seed={16} />
      <Info titel="Drei Räder." info="Van Raam Easy Rider: sicher und bequem." from={TT.drei[0] + 2} to={TT.drei[1] - 8} y={IY} k={1} seed={17} />
      <Info titel="–20 € Inspektion." info="Winter-Aktion bis 28.02. Termin online anfragen." from={TT.winter[0] + 2} to={TT.winter[1] - 8} y={IY} k={1} seed={18} />

      {/* Riser: Marken fliegen aus der Allee */}
      {f >= TT.marken[0] - 6 && f < TT.ende[0] + 20 && (() => {
        const L = [['ktm', 0.10, 0.06, 360], ['isy', 0.56, 0.12, 300], ['vdv', 0.08, 0.34, 400], ['qio', 0.60, 0.38, 250], ['gudereit', 0.10, 0.58, 390], ['vanraam', 0.56, 0.62, 340], ['victoria', 0.12, 0.80, 290], ['stevens', 0.50, 0.90, 420]] as const;
        const out = easeIO((f - (TT.ende[0] - 4)) / 16);
        return (
          <div style={{position: 'absolute', left: 0, top: 470, width: 1080, height: 1000, perspective: 1600}}>
            {L.map(([m, x, y, w], i) => {
              const sp = spring({frame: f - (TT.marken[0] + i * 4), fps, config: {damping: 14, stiffness: 80, mass: 1}});
              return <Img key={m} src={staticFile(`marke/m-${m}.png`)} style={{position: 'absolute', left: x * 1080, top: y * 1000, width: w * 0.85, transform: `translate3d(${(1 - sp) * (i % 2 ? 180 : -180)}px, ${(1 - sp) * -60}px, ${(1 - sp) * -1000 + out * 900}px)`, opacity: clamp(sp * 1.6) * (1 - out), filter: 'drop-shadow(0 18px 24px rgba(40,22,8,.28)) drop-shadow(0 0 18px rgba(244,239,234,.8))'}} />;
            })}
          </div>
        );
      })()}
      <Type lines={[{t: 'Acht Marken.', size: 96}, {t: 'Ein Laden.', it: true, size: 96, color: T.rot}]} x={64} y={IY} size={96} inF={TT.marken[0]} outF={TT.ende[0] - 6} seed={21} lead={1.0} light />

      {/* === Finale 55–65 s === */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(244,239,234,0) 10%, rgba(244,239,234,.82) 26%, rgba(244,239,234,.82) 72%, rgba(244,239,234,0) 90%)', opacity: interpolate(f, [TT.ende[0], TT.ende[0] + 30], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
      <Assemble src="marke/logo.png" imgW={800} imgH={800 * (837 / 1600)} cx={540} cy={640}
        cols={logoTiles.cols} rows={logoTiles.rows} tiles={logoTiles.tiles as [number, number][]} from={{x: 540, y: H * 0.5, r: 900}} start={TT.ende[0] - 2} dur={62} seed={41} spreadToCamera={0.6} finalFade={14} />
      {f >= TT.ende[0] + 54 && (() => {
        const t = spring({frame: f - (TT.ende[0] + 58), fps, config: {damping: 18, stiffness: 70}});
        return (
          <div style={{position: 'absolute', left: 0, width: 1080, top: 960, textAlign: 'center', opacity: clamp(t * 1.5), transform: `translateY(${(1 - t) * 40}px)`}}>
            <div style={{fontFamily: 'Outfit', fontWeight: 800, fontSize: 84, letterSpacing: '-0.02em', color: T.graphit}}>www.velo-center.de</div>
            <div style={{margin: '14px auto 0', height: 6, width: 640 * easeOut3((f - (TT.ende[0] + 68)) / 24), background: T.rot, borderRadius: 3}} />
          </div>
        );
      })()}
      <Type lines={[{t: 'Rad aussuchen.', size: 76}, {t: 'Probe fahren in Wörth.', it: true, size: 76, color: T.rot}]} x={0} align="center" W={1080} y={1120} size={76} inF={TT.ende[0] + 74} outF={DUR_TT + 300} seed={19} lead={1.14} />
      {f >= TT.ende[0] + 120 && (() => {
        const t = spring({frame: f - (TT.ende[0] + 124), fps, config: {damping: 16, stiffness: 80}});
        return <div style={{position: 'absolute', left: 0, width: 1080, top: 1330, textAlign: 'center', fontFamily: 'Outfit', fontWeight: 700, fontSize: 40, letterSpacing: '0.16em', color: T.graphit, opacity: clamp(t * 1.5) * 0.85, transform: `translateY(${(1 - t) * 24}px)`}}>VELOCENTER HESSERT · WÖRTH AM RHEIN</div>;
      })()}

      <Grain />

      {bgm && <Audio src={staticFile('audio/v2/musik-tt.wav')} volume={fr => (spr ? 0.8 - 0.5 * duck(fr) : 0.8)} />}
      {spr && SPRACHE.map(s => <Sequence key={s.k} from={s.from} layout="none"><Audio src={staticFile(`audio/sprache/${s.k}.wav`)} volume={1} /></Sequence>)}
      {ton && (
        <>
          <Audio src={staticFile('audio/laub-rascheln.wav')} loop volume={fr => 0.24 * interpolate(fr, [0, 20, DUR_TT - 40, DUR_TT], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} />
          {klickTon.map((k, i) => <Sequence key={i} from={k - 1}><Audio src={staticFile('audio/v2/tick.wav')} volume={0.6} /></Sequence>)}
          <Sequence from={B(1) - 6}><Audio src={staticFile('audio/wind-boe.wav')} volume={0.7} /></Sequence>
          <Sequence from={sec(20) - 8}><Audio src={staticFile('audio/whoosh.wav')} volume={0.35} /></Sequence>
          <Sequence from={TT.marken[0]}><Audio src={staticFile('audio/whoosh.wav')} volume={0.45} /></Sequence>
          <Sequence from={TT.ende[0] - 6}><Audio src={staticFile('audio/wind-boe.wav')} volume={0.6} /></Sequence>
        </>
      )}
    </AbsoluteFill>
  );
};
