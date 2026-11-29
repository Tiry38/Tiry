import React from 'react';
import {OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {LeafShadows} from './Leaves';
import {T} from './theme';

export type Screen = {src: string; from: number; to: number; startFrom: number; rate?: number; zoom?: (f: number) => {s: number; ox: number; oy: number}};
type Props = {x: number; y: number; w: number; screens: Screen[]; rotY: (f: number) => number; rotX?: (f: number) => number; lift?: (f: number) => number; aspect?: number; opacity?: number};

// Eigenes, schlichtes Gerät (kein Stock-Mockup): Graphit-Körper, Display = echte Aufnahme der Live-Seite
export const Phone: React.FC<Props> = ({x, y, w, screens, rotY, rotX = () => 6, lift = () => 0, aspect = 1977 / 1179, opacity = 1}) => {
  const f = useCurrentFrame();
  const bz = w * 0.035, sw = w - 2 * bz, sh = sw * aspect, h = sh + 2 * bz + w * 0.09;
  const ry = rotY(f), rx = rotX(f), ly = lift(f);
  const rad = w * 0.13;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, perspective: 2200, opacity}}>
      {/* Schatten auf der Straße */}
      <div style={{position: 'absolute', left: w * 0.1, top: h * 0.96 + ly * 0.3, width: w * 0.8, height: w * 0.12, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(40,22,8,.45), rgba(40,22,8,0))', filter: 'blur(10px)', transform: `translateX(${ry * 3}px) scaleX(${1 - ly / 900})`}} />
      <div style={{position: 'absolute', inset: 0, transform: `translateY(${-ly}px) rotateY(${ry}deg) rotateX(${rx}deg)`, transformStyle: 'preserve-3d'}}>
        {/* Körper */}
        <div style={{position: 'absolute', inset: 0, borderRadius: rad, background: `linear-gradient(${120 + ry * 2}deg, #3a3e48 0%, ${T.graphit} 38%, #0d0f13 100%)`, boxShadow: `0 ${w * 0.08}px ${w * 0.16}px rgba(45,25,8,.38), inset 0 0 0 2px rgba(255,255,255,.08), inset ${-ry * 0.4}px 0 ${w * 0.02}px rgba(255,255,255,.12)`}} />
        {/* Display */}
        <div style={{position: 'absolute', left: bz, top: bz + w * 0.06, width: sw, height: sh, borderRadius: rad - bz, overflow: 'hidden', background: '#f4efea'}}>
          {screens.map((sc, i) => {
            if (f < sc.from - 1 || f > sc.to + 1) return null;
            const z = sc.zoom ? sc.zoom(f) : {s: 1, ox: 0.5, oy: 0.5};
            return (
              <Sequence key={i} from={sc.from} durationInFrames={sc.to - sc.from} layout="none">
                <div style={{position: 'absolute', inset: 0, transform: `scale(${z.s})`, transformOrigin: `${z.ox * 100}% ${z.oy * 100}%`}}>
                  <OffthreadVideo src={staticFile(sc.src)} startFrom={Math.round(sc.startFrom * 30)} playbackRate={sc.rate ?? 1} muted style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top'}} />
                </div>
              </Sequence>
            );
          })}
          <LeafShadows w={sw} h={sh} seed={77} strength={0.17} />
          {/* ein einziger, weicher Lichtreflex, der mit der Drehung wandert */}
          <div style={{position: 'absolute', inset: 0, background: `linear-gradient(${105}deg, rgba(255,255,255,0) ${30 + ry * 2}%, rgba(255,255,255,.13) ${40 + ry * 2}%, rgba(255,255,255,0) ${52 + ry * 2}%)`}} />
        </div>
        {/* Hörer/Insel */}
        <div style={{position: 'absolute', left: w / 2 - w * 0.13, top: bz + w * 0.016, width: w * 0.26, height: w * 0.03, borderRadius: 99, background: '#05060a'}} />
      </div>
    </div>
  );
};
