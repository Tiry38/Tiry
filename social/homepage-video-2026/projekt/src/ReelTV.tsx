import React from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Assemble} from './Assemble';
import {LeafField} from './Leaves';
import {Phone} from './Phone';
import {Type} from './Type';
import {T, clamp, easeIO, easeOut3} from './theme';
import logoTiles from './logo-tiles.json';
import radTiles from './rad-tiles.json';
import {B, Cam, DeskCam, DUR4, Grain, Info, S4, TAB_START, TAKE_B, fadeIO, useFonts} from './ReelV4';

// ===== Velo-TV: Fassung 4 im Querformat 1920×1080 (Ladenfernseher), gleiche Zeiten und Musik wie das Reel =====
export const DUR_TV = DUR4;
type TVProps = {bgm: boolean; ton: boolean};
const W = 1920, H = 1080, L = 110; // linker Rand

const Plate: React.FC = () => {
  const seg = (src: string, from: number, dur: number, start: number, rate: number) => (
    <Sequence from={from} durationInFrames={dur} layout="none">
      <OffthreadVideo src={staticFile(src)} startFrom={Math.round(start * 30)} playbackRate={rate} muted style={{position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover'}} />
    </Sequence>
  );
  return (
    <AbsoluteFill style={{filter: 'saturate(1.05)'}}>
      {seg('clips/tv-allee.mp4', 0, 612, 0, 0.58)}
      {seg('clips/tv-nass.mp4', 600, DUR4 - 600, 0, 0.16)}
    </AbsoluteFill>
  );
};

export const ReelTV: React.FC<TVProps> = ({bgm, ton}) => {
  useFonts();
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const k = 1;
  const infoY = H - 250;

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
  const radStart = B(3) + 4;

  const lagerIn = spring({frame: f - (S4.lager[0] + 2), fps, config: {damping: 16, stiffness: 60}});
  const lagerOut = easeIO((f - (S4.lager[1] - 12)) / 18);
  const W0 = 1460, TX = 1010, TY = 450;
  const camA: Cam[] = [
    {t: 0.0, s: 1.0, fx: 0.5, fy: 0.5}, {t: 1.4, s: 1.7, fx: 0.38, fy: 0.12}, {t: 2.5, s: 1.7, fx: 0.38, fy: 0.12},
    {t: 3.1, s: 1.0, fx: 0.5, fy: 0.5}, {t: 4.9, s: 1.0, fx: 0.5, fy: 0.5}, {t: 5.8, s: 1.4, fx: 0.42, fy: 0.36},
    {t: 6.8, s: 1.55, fx: 0.62, fy: 0.27}, {t: 8.4, s: 1.2, fx: 0.5, fy: 0.5}, {t: 10.5, s: 1.15, fx: 0.5, fy: 0.55}, {t: 17.5, s: 1.15, fx: 0.5, fy: 0.55},
  ];
  const camB: Cam[] = [
    {t: 0.0, s: 1.55, fx: 0.36, fy: 0.6}, {t: 2.4, s: 1.55, fx: 0.32, fy: 0.6}, {t: 3.0, s: 1.2, fx: 0.5, fy: 0.5},
    {t: 6.4, s: 1.2, fx: 0.5, fy: 0.5}, {t: 7.2, s: 1.55, fx: 0.4, fy: 0.3}, {t: 8.4, s: 1.6, fx: 0.3, fy: 0.58},
    {t: 9.6, s: 1.2, fx: 0.5, fy: 0.5}, {t: 10.6, s: 1.55, fx: 0.66, fy: 0.45}, {t: 12.2, s: 1.65, fx: 0.65, fy: 0.62}, {t: 15.5, s: 1.65, fx: 0.65, fy: 0.62},
  ];
  const dreiIn = spring({frame: f - (S4.drei[0] - 10), fps, config: {damping: 16, stiffness: 60}});
  const dreiOut = easeIO((f - (S4.drei[1] - 10)) / 18);
  const trOut = easeIO((f - (S4.treffen[1] - 10)) / 18);
  const phIn = spring({frame: f - (S4.treffen[0] + 14), fps, config: {damping: 16, stiffness: 60, mass: 1.2}});
  const termIn = spring({frame: f - (S4.termin[0] - 6), fps, config: {damping: 16, stiffness: 60}});
  const termOut = easeIO((f - (S4.termin[1] - 10)) / 16);

  return (
    <AbsoluteFill style={{background: T.papier, overflow: 'hidden'}}>
      <Plate />
      <AbsoluteFill style={{background: 'radial-gradient(110% 90% at 50% 40%, rgba(255,236,200,0) 55%, rgba(40,20,6,.32) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(20,12,6,0) 58%, rgba(20,12,6,.42) 82%, rgba(20,12,6,.5) 100%)', opacity: fadeIO(f, S4.homepage[0] + 20, S4.termin[1], 20, 20)}} />
      <LeafField W={W} H={H} count={48} seed={11} gusts={[0, B(4) - 6, TAKE_B - 4, B(25)]} />

      {/* === Begrüßung: Logo oben mittig, Satz links, Tablet rechts mit laufender Startseite === */}
      {f < B(3) + 16 && (() => {
        const out = easeIO((f - (B(3) - 6)) / 20);
        const lg = spring({frame: f + 6, fps, config: {damping: 20, stiffness: 120}});
        return <Img src={staticFile('marke/logo.png')} style={{position: 'absolute', left: (W - 400) / 2, top: 34 - out * 220, width: 400, transform: `scale(${0.96 + 0.04 * lg})`, opacity: 1 - out, filter: 'drop-shadow(0 10px 18px rgba(40,22,8,.25)) drop-shadow(0 0 22px rgba(244,239,234,.7))'}} />;
      })()}
      <Type lines={[{t: 'Schau mal, was', size: 104}, {t: 'du jetzt live', size: 104}, {t: 'siehst.', it: true, size: 104, color: T.rot}]} x={L} y={300} size={104} inF={4} outF={B(3) - 8} seed={2} lead={1.0} />
      {f < B(3) + 24 && (() => {
        const tin = spring({frame: f - 8, fps, config: {damping: 16, stiffness: 55, mass: 1.2}});
        const tout = easeIO((f - (B(3) - 8)) / 22);
        const tw = 760, th = tw * (920 / 1366), bz = 16;
        const x = 1070 + (1 - tin) * 260, y = 300 - tout * 120;
        return (
          <div style={{position: 'absolute', left: x, top: y, width: tw, height: th + 2 * bz, perspective: 2400, opacity: 1 - tout}}>
            <div style={{position: 'absolute', inset: 0, transform: `rotateY(${-14 + 8 * tin}deg) rotateX(${4 + tout * 26}deg) scale(${0.92 + 0.08 * tin - tout * 0.2})`, transformStyle: 'preserve-3d'}}>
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
      <Info titel="Unsere neue Homepage" info="Mit vielen Vorteilen für dich: www.velo-center.de" from={10} to={B(3) - 8} y={infoY} k={k} seed={6} x={L} w={660} />

      {/* Bääm: Laub wird zum KTM Macina Aera 872 LFC (Sage Green) */}
      <Assemble src="marke/rad-aera872.png" imgW={1060} imgH={1060 * (radTiles.h / radTiles.w)} cx={1270} cy={560}
        cols={radTiles.cols} rows={radTiles.rows} tiles={radTiles.tiles as [number, number][]} from={{x: 1270, y: H * 0.6, r: 800}} start={radStart} dur={62} seed={33} spreadToCamera={0.8} finalFade={10} hideAt={S4.lager[0] - 10} />
      <Type lines={[{t: 'Und was steht', size: 104}, {t: 'gerade im Laden?', it: true, size: 104, color: T.rot}]} x={L} y={330} size={104} inF={B(3) + 8} outF={S4.lager[0] - 4} seed={7} lead={1.0} />

      {/* === Auf Lager === */}
      <DeskCam W={W} src="clips/v3-a.mp4" from={S4.lager[0]} to={TAKE_B + 6} start={0} keys={camA} W0={W0} tx={TX} ty={TY} enter={lagerIn} exit={easeIO((f - (TAKE_B - 10)) / 16)} clipH={infoY - 20} maus={mA && mA.maus.length ? mA.maus : undefined} klicks={kA} />
      <DeskCam W={W} src="clips/v4-b.mp4" from={TAKE_B} to={S4.lager[1]} start={0} keys={camB} W0={W0} tx={TX} ty={TY} enter={easeIO((f - (TAKE_B + 2)) / 16)} exit={lagerOut} clipH={infoY - 20} maus={mB && mB.maus.length ? mB.maus : undefined} klicks={kB} />
      {f > TAKE_B - 22 && f < TAKE_B + 26 && <LeafField W={W} H={H} count={20} seed={51} near gusts={[TAKE_B - 14]} speed={1.5} />}
      <Info titel="Auf Lager" info="Ein Klick im Menü, und du bist in unserem Live-Bestand." from={S4.lager[0] + 4} to={ltA(4.8)} y={infoY} k={k} seed={10} x={L} w={1500} />
      <Info titel="Immer aktuell" info="Mit Stand-Datum und den aktuellen Sonderangeboten." from={ltA(5.0)} to={ltA(8.4)} y={infoY} k={k} seed={11} x={L} w={1500} />
      <Info titel="Unser Bestand" info="Scroll durch alles, was gerade bei uns steht. Jedes Rad mit Preis." from={ltA(8.6)} to={TAKE_B - 10} y={infoY} k={k} seed={12} x={L} w={1500} />
      <Info titel="Bald im Laden" info="Schon bestellt? Du siehst die voraussichtliche Lieferwoche." from={ltB(0.1)} to={ltB(2.4)} y={infoY} k={k} seed={13} x={L} w={1500} />
      <Info titel="Farbe wählen" info="Jede Farbe mit Bild und Verfügbarkeit. Hier: i:SY Adventure in Opal Green." from={ltB(2.6)} to={ltB(6.6)} y={infoY} k={k} seed={14} x={L} w={1500} />
      <Info titel="Suchen" info="Marke oder Modell eintippen. Die Liste filtert sofort." from={ltB(6.8)} to={ltB(9.0)} y={infoY} k={k} seed={17} x={L} w={1500} />
      <Info titel="Alle Details" info="Größe, Farbe, Motor, Akku und Preis auf einen Blick." from={ltB(9.2)} to={ltB(12.1)} y={infoY} k={k} seed={15} x={L} w={1500} />
      <Info titel="Probe fahren" info="Probefahrt per WhatsApp anfragen, direkt beim Rad." from={ltB(12.3)} to={S4.lager[1] - 10} y={infoY} k={k} seed={16} x={L} w={1500} />

      {/* === E-Dreiräder === */}
      <DeskCam W={W} src="clips/v2-drei.mp4" from={S4.drei[0]} to={S4.drei[1]} start={4.6} rate={1.0} keys={[{t: 4.6, s: 1.3, fx: 0.4, fy: 0.42}, {t: 6.6, s: 1.3, fx: 0.4, fy: 0.42}, {t: 9.6, s: 1.2, fx: 0.48, fy: 0.62}]} W0={W0} tx={TX} ty={TY} enter={dreiIn} exit={dreiOut} clipH={infoY - 20} />
      <Info titel="E-Dreiräder" info="Van Raam Easy Rider: kippt beim Anhalten nicht. Probe fahren bei uns." from={S4.drei[0] + 4} to={S4.drei[1] - 8} y={infoY} k={k} seed={20} x={L} w={1500} />

      {/* === i:SY-Treffen: Galerie geneigt und weich, keine Gesichter erkennbar; Handy rechts === */}
      {f >= S4.treffen[0] - 12 && f < S4.treffen[1] + 14 && (() => {
        const e = fadeIO(f, S4.treffen[0], S4.treffen[1], 12, 12);
        const gw = 1200, gh = gw * (1080 / 1920);
        return (
          <div style={{position: 'absolute', left: 0, top: 60, width: 1500, height: 760, perspective: 1100, opacity: e,
            WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 22%, #000 80%, transparent 100%)', maskImage: 'linear-gradient(180deg, transparent 0%, #000 22%, #000 80%, transparent 100%)'}}>
            <div style={{position: 'absolute', left: (1500 - gw) / 2, top: 230, width: gw, height: gh, transform: `rotateX(66deg) rotateZ(-8deg) scale(${1.35 + 0.1 * easeIO((f - S4.treffen[0]) / 150)})`, transformOrigin: '50% 40%', filter: 'blur(3.2px) saturate(1.05)', borderRadius: 14, overflow: 'hidden'}}>
              <Sequence from={S4.treffen[0] - 12} durationInFrames={S4.treffen[1] - S4.treffen[0] + 26} layout="none">
                <OffthreadVideo src={staticFile('clips/v4-treffen.mp4')} startFrom={Math.round(2.6 * 30)} playbackRate={0.9} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
              </Sequence>
            </div>
          </div>
        );
      })()}
      {f > S4.treffen[0] + 10 && f < S4.treffen[1] + 16 && (
        <Phone x={1440 + (1 - phIn) * 500} y={110 + (1 - phIn) * 300 - trOut * 900} w={360} opacity={1 - trOut}
          rotY={fr => -20 + 8 * easeIO((fr - S4.treffen[0]) / 150)} rotX={() => 5} lift={fr => 12 + 8 * Math.sin(fr / 40)}
          screens={[{src: 'clips/treffen-handy.mp4', from: S4.treffen[0] + 10, to: S4.treffen[1] + 16, startFrom: 0.6, rate: 1.0}]} />
      )}
      <Info titel="Warst du dabei?" info="Such dich! 77 Fotos und Videos der i:SY-Treffen, sortiert nach Jahr." from={S4.treffen[0] + 6} to={S4.treffen[1] - 8} y={infoY} k={k} seed={21} x={L} w={1200} />

      {/* === Marken === */}
      {f >= S4.marken[0] - 10 && f < S4.marken[1] + 20 && (() => {
        const M = [['ktm', 0.06, 0.08, 430], ['isy', 0.30, 0.12, 340], ['vdv', 0.52, 0.10, 440], ['qio', 0.79, 0.08, 260],
          ['gudereit', 0.06, 0.48, 420], ['vanraam', 0.30, 0.50, 380], ['victoria', 0.54, 0.46, 300], ['stevens', 0.74, 0.56, 400]] as const;
        const out = easeIO((f - (S4.marken[1] - 12)) / 18);
        return (
          <div style={{position: 'absolute', left: 0, top: 80, width: W, height: 640, perspective: 1600}}>
            {M.map(([m, x, y, w], i) => {
              const sp = spring({frame: f - (S4.marken[0] + 4 + i * 6), fps, config: {damping: 15, stiffness: 70, mass: 1.1}});
              const drift = Math.sin((f + i * 40) / 50) * 8;
              return <Img key={m} src={staticFile(`marke/m-${m}.png`)} style={{position: 'absolute', left: x * W, top: y * 640 + drift, width: w, transform: `translate3d(${(1 - sp) * (i % 2 ? 200 : -200) + out * 900}px, ${(1 - sp) * -80}px, ${(1 - sp) * -900}px) rotateY(${(1 - sp) * (i % 2 ? -40 : 40)}deg)`, opacity: clamp(sp * 1.6) * (1 - out), filter: 'drop-shadow(0 18px 24px rgba(40,22,8,.28)) drop-shadow(0 0 18px rgba(244,239,234,.75))'}} />;
            })}
          </div>
        );
      })()}
      <Info titel="Unsere Marken" info="KTM, i:SY, Velo de Ville, QiO, Gudereit, Van Raam, Victoria und Stevens: alles auf einer Seite." from={S4.marken[0] + 8} to={S4.marken[1] - 8} y={infoY} k={k} seed={23} x={L} w={1500} />

      {/* === Termin === */}
      <DeskCam W={W} src="clips/tv-explo.mp4" from={S4.termin[0]} to={S4.termin[1]} start={3.1} rate={0.5} keys={[{t: 3.1, s: 1.0, fx: 0.5, fy: 0.5}, {t: 6, s: 1.08, fx: 0.42, fy: 0.45}]} W0={W0} tx={TX} ty={TY} enter={termIn} exit={termOut} clipH={infoY - 20} />
      <Info titel="Termin in 30 Sekunden" info="Probefahrt oder Werkstatt: Wunschtag wählen und absenden." from={S4.termin[0] + 10} to={S4.termin[1] - 6} y={infoY} k={k} seed={22} x={L} w={1500} />

      {/* === Finale === */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(244,239,234,0) 4%, rgba(244,239,234,.82) 22%, rgba(244,239,234,.82) 92%, rgba(244,239,234,.6) 100%)', opacity: interpolate(f, [S4.ende[0] + 20, S4.ende[0] + 60], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
      <Assemble src="marke/logo.png" imgW={720} imgH={720 * (837 / 1600)} cx={W / 2} cy={330}
        cols={logoTiles.cols} rows={logoTiles.rows} tiles={logoTiles.tiles as [number, number][]} from={{x: W / 2, y: H * 0.5, r: 1100}} start={S4.ende[0] + 2} dur={70} seed={41} spreadToCamera={0.6} finalFade={14} />
      {f >= S4.ende[0] + 62 && (() => {
        const t = spring({frame: f - (S4.ende[0] + 66), fps, config: {damping: 18, stiffness: 70}});
        return (
          <div style={{position: 'absolute', left: 0, width: W, top: 560, textAlign: 'center', opacity: clamp(t * 1.5), transform: `translateY(${(1 - t) * 40}px)`}}>
            <div style={{fontFamily: 'Outfit', fontWeight: 800, fontSize: 86, letterSpacing: '-0.02em', color: T.graphit}}>www.velo-center.de</div>
            <div style={{margin: '12px auto 0', height: 6, width: 640 * easeOut3((f - (S4.ende[0] + 76)) / 24), background: T.rot, borderRadius: 3}} />
          </div>
        );
      })()}
      <Type lines={[{t: 'Neue Homepage. ', size: 72}, {t: 'Jetzt live anschauen.', it: true, size: 72, color: T.rot}]} x={0} align="center" W={W} y={720} size={72} inF={S4.ende[0] + 80} outF={DUR4 + 300} seed={19} lead={1.1} />
      {f >= S4.ende[0] + 100 && (() => {
        const ms = ['ktm', 'isy', 'vdv', 'qio', 'gudereit', 'vanraam', 'victoria', 'stevens'];
        return (
          <div style={{position: 'absolute', left: 120, width: W - 240, top: 930, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 46}}>
            {ms.map((m, i) => {const sp = spring({frame: f - (S4.ende[0] + 100 + i * 4), fps, config: {damping: 16, stiffness: 90}}); return <Img key={m} src={staticFile(`marke/m-${m}.png`)} style={{height: m === 'stevens' ? 24 : m === 'gudereit' ? 40 : 56, opacity: clamp(sp * 1.5) * 0.9, transform: `translateY(${(1 - sp) * 30}px)`}} />;})}
          </div>
        );
      })()}

      <Grain />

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
