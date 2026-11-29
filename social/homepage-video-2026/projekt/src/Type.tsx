import React from 'react';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {T, clamp, easeIn2, rng} from './theme';

export type Line = {t: string; it?: boolean; color?: string; size?: number; dx?: number};
type Props = {lines: Line[]; x: number; y: number; size: number; inF: number; outF: number; seed?: number; light?: boolean; align?: 'left' | 'right' | 'center'; lead?: number; block?: boolean; W?: number};

// Typografie als Architektur: Buchstaben fallen wie Laub aus der Tiefe ein (Feder), der Wind nimmt sie wieder mit.
export const Type: React.FC<Props> = ({lines, x, y, size, inF, outF, seed = 1, light = false, align = 'left', lead = 0.9, block = false, W = 1080}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (f < inF - 2 || f > outF + 40) return null;
  const r = rng(seed);
  let li = 0, gi = 0;
  let yy = 0;
  return (
    <div style={{position: 'absolute', left: align === 'left' ? x : align === 'center' ? 0 : undefined, right: align === 'right' ? x : undefined, width: align === 'center' ? W : undefined, top: y, perspective: 1400, textAlign: align}}>
      {lines.map((L, k) => {
        const sz = L.size ?? size;
        const top = yy; yy += sz * lead;
        const chars = [...L.t];
        const lineEl = (
          <div key={k} style={{position: 'absolute', left: align === 'left' ? (L.dx ?? 0) : align === 'center' ? 0 : undefined, right: align === 'right' ? (L.dx ?? 0) : align === 'center' ? 0 : undefined, top, whiteSpace: 'pre', fontFamily: 'Outfit', fontWeight: L.it ? 800 : 900, fontStyle: L.it ? 'italic' : 'normal', fontSize: sz, letterSpacing: '-0.035em', lineHeight: 1, color: L.color ?? (L.it ? T.wein : light ? T.papier : T.graphit), transformStyle: 'preserve-3d'}}>
            {chars.map((ch, i) => {
              const d = block ? inF + li * 5 : inF + li * 4 + i * 0.7; gi++;
              const sp = spring({frame: f - d, fps, config: {mass: 0.9, damping: 13, stiffness: 90}});
              const rz0 = (r() - 0.5) * 70, rx0 = 40 + r() * 50, dx0 = (r() - 0.3) * 160, dy0 = -120 - r() * 160;
              // Austritt: Böe von links nach rechts
              const o = clamp((f - (outF + i * 0.9 + li * 3)) / 16);
              const oe = easeIn2(o);
              const ex = oe * (260 + r() * 260), ey = -oe * (40 + r() * 120), er = oe * (r() - 0.2) * 260;
              const bk = block ? 0 : 1;
              const tx = bk * dx0 * (1 - sp) + ex, ty = bk * dy0 * (1 - sp) + ey + (block ? 60 * (1 - sp) : 0), tz = -700 * (1 - sp);
              const op = clamp(sp * 2.2) * (1 - clamp(o * 1.4));
              return (
                <span key={i} style={{display: 'inline-block', transform: `translate3d(${tx}px,${ty}px,${tz}px) rotateZ(${bk * rz0 * (1 - sp) + er}deg) rotateX(${bk * rx0 * (1 - sp)}deg)`, opacity: op, textShadow: light ? '0 2px 4px rgba(0,0,0,.55), 0 8px 30px rgba(0,0,0,.6)' : `0 18px 36px rgba(60,32,10,.28), 0 0 26px rgba(244,239,234,.4)`}}>{ch}</span>
              );
            })}
          </div>
        );
        li++;
        return lineEl;
      })}
    </div>
  );
};
