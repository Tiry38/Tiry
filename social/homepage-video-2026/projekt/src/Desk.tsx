import React from 'react';
import {OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {LeafShadows} from './Leaves';
import {Screen} from './Phone';
import {T} from './theme';

type Props = {x: number; y: number; w: number; screens: Screen[]; rotY: (f: number) => number; rotX?: (f: number) => number; lift?: (f: number) => number; opacity?: number; reflect?: boolean};

// Desktop-Ansicht als schwebende Fläche in der Allee: hauchdünner Graphit-Rahmen, Laubschatten, Spiegelung auf der Straße
export const Desk: React.FC<Props> = ({x, y, w, screens, rotY, rotX = () => 4, lift = () => 0, opacity = 1, reflect = true}) => {
  const f = useCurrentFrame();
  const fr = w * 0.012, h = (w - 2 * fr) * (1080 / 1920) + 2 * fr;
  const ry = rotY(f), rx = rotX(f), ly = lift(f);
  const content = (mirror: boolean) => (
    <div style={{position: 'absolute', left: fr, top: fr, width: w - 2 * fr, height: h - 2 * fr, borderRadius: w * 0.012, overflow: 'hidden', background: T.papier}}>
      {screens.map((sc, i) => {
        if (f < sc.from - 1 || f > sc.to + 1) return null;
        const z = sc.zoom ? sc.zoom(f) : {s: 1, ox: 0.5, oy: 0.5};
        const o = Math.min(1, (f - sc.from) / 8, (sc.to - f) / 8 + 1);
        return (
          <Sequence key={i} from={sc.from} durationInFrames={sc.to - sc.from} layout="none">
            <div style={{position: 'absolute', inset: 0, transform: `scale(${z.s})`, transformOrigin: `${z.ox * 100}% ${z.oy * 100}%`, opacity: i === 0 ? 1 : Math.max(0, o)}}>
              <OffthreadVideo src={staticFile(sc.src)} startFrom={Math.round(sc.startFrom * 30)} playbackRate={sc.rate ?? 1} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
            </div>
          </Sequence>
        );
      })}
      {!mirror && <LeafShadows w={w} h={h} seed={91} strength={0.14} />}
      {!mirror && <div style={{position: 'absolute', inset: 0, background: `linear-gradient(105deg, rgba(255,255,255,0) ${28 + ry * 2}%, rgba(255,255,255,.12) ${38 + ry * 2}%, rgba(255,255,255,0) ${50 + ry * 2}%)`}} />}
    </div>
  );
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, perspective: 2600, opacity}}>
      <div style={{position: 'absolute', inset: 0, transform: `translateY(${-ly}px) rotateY(${ry}deg) rotateX(${rx}deg)`, transformStyle: 'preserve-3d'}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: w * 0.018, background: `linear-gradient(${120 + ry * 2}deg, #3a3e48, ${T.graphit} 45%, #0d0f13)`, boxShadow: `0 ${w * 0.05}px ${w * 0.1}px rgba(45,25,8,.4), inset 0 0 0 1.5px rgba(255,255,255,.1)`}} />
        {content(false)}
        {reflect && (
          <div style={{position: 'absolute', left: 0, top: h + 18 + ly * 2, width: w, height: h, transform: 'scaleY(-1)', opacity: 0.32, filter: 'blur(5px) saturate(.9)', WebkitMaskImage: 'linear-gradient(0deg, #000 0%, transparent 55%)', maskImage: 'linear-gradient(0deg, #000 0%, transparent 55%)'}}>
            <div style={{position: 'absolute', inset: 0, borderRadius: w * 0.018, background: T.graphit}} />
            {content(true)}
          </div>
        )}
      </div>
    </div>
  );
};
