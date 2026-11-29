import React from 'react';
import {AbsoluteFill, Img, continueRender, delayRender, staticFile, useVideoConfig} from 'remotion';
import {Type} from './Type';
import {T} from './theme';

// Titelbild: Frage + echte Lagerkarte (Preis, UVP, Angebot) + Adresse – auch klein im Raster lesbar
export const Cover: React.FC<{feed: boolean}> = ({feed}) => {
  const {height: H} = useVideoConfig();
  const [h] = React.useState(() => delayRender('Schriften'));
  React.useEffect(() => {
    const a = new FontFace('Outfit', `url(${staticFile('marke/outfit-latin.woff2')})`, {weight: '300 900'});
    a.load().then(x => {document.fonts.add(x); continueRender(h);});
  }, [h]);
  const k = feed ? 0.82 : 1, top = feed ? 60 : 250;
  const cw = 520 * k, ch = cw * (826 / 610);
  return (
    <AbsoluteFill style={{background: T.papier}}>
      <Img src={staticFile('marke/titel-allee.jpg')} style={{position: 'absolute', width: 1080, height: 1920, top: (H - 1920) / 2, objectFit: 'cover'}} />
      <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 38%, rgba(255,236,200,0) 55%, rgba(40,20,6,.28) 100%)'}} />
      <Type lines={[{t: 'Neue Homepage.', size: 118 * k}, {t: 'Sieh live, was', it: true, size: 100 * k, color: T.wein}, {t: 'im Laden steht.', it: true, size: 100 * k, color: T.rot}]} x={60} y={top + 10} size={150} inF={-300} outF={99999} seed={3} lead={0.98} />
      <div style={{position: 'absolute', left: feed ? 560 : 500, top: feed ? 470 : top + 520, width: cw, height: ch, transform: 'perspective(1600px) rotateY(-14deg) rotateZ(2deg)', filter: 'drop-shadow(0 40px 50px rgba(40,22,8,.45))'}}>
        <Img src={staticFile('clips/karte-every.png')} style={{width: '100%', height: '100%'}} />
      </div>
      <div style={{position: 'absolute', left: 64, top: feed ? 1060 : top + 1140, fontFamily: 'Outfit', color: T.papier, textShadow: '0 2px 4px rgba(0,0,0,.55), 0 10px 30px rgba(0,0,0,.6)'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 16, fontSize: 64 * k, fontWeight: 900, letterSpacing: '-0.03em'}}>
          <span style={{width: 30 * k, height: 30 * k, borderRadius: '50%', background: T.rot, boxShadow: `0 0 0 ${8 * k}px rgba(200,16,46,.18)`}} />Live-Bestand
        </div>
        <div style={{fontSize: 50 * k, fontWeight: 800, marginTop: 6, letterSpacing: '-0.02em'}}>www.velo-center.de</div>
      </div>
    </AbsoluteFill>
  );
};
