import React from 'react';
import {useCurrentFrame} from 'remotion';
import {LEAF_PATHS, VEINS} from './leafShapes';
import {T, rng} from './theme';

export type LeafSVGProps = {kind: number; color: string; size: number; shade?: number};
export const LeafSVG: React.FC<LeafSVGProps> = ({kind, color, size, shade = 0}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{display: 'block', overflow: 'visible'}}>
    <defs>
      <linearGradient id={`lg${kind}${color.slice(1)}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={color} />
        <stop offset="1" stopColor={color} stopOpacity={1} />
      </linearGradient>
    </defs>
    <path d={LEAF_PATHS[kind]} fill={color} />
    <path d={LEAF_PATHS[kind]} fill="#000" opacity={0.18 * shade} />
    <path d={VEINS[kind]} stroke="#3b1a08" strokeOpacity={0.28} strokeWidth={1.6} fill="none" />
  </svg>
);

// Wind (Böen) als Funktion der Zeit in Bildern; gemeinsam für alle Ebenen
export const gust = (f: number, gusts: number[]) =>
  gusts.reduce((acc, g) => acc + Math.exp(-Math.pow((f - g) / 14, 2)), 0);

type Props = {W: number; H: number; count: number; seed: number; near?: boolean; gusts?: number[]; opacity?: number; speed?: number};
// Fallendes 3D-Laub: Tiefe = Größe/Unschärfe/Tempo; Böen blasen es seitlich weg
export const LeafField: React.FC<Props> = ({W, H, count, seed, near = false, gusts = [], opacity = 1, speed = 1}) => {
  const f = useCurrentFrame();
  const r = rng(seed);
  const leaves = [];
  for (let i = 0; i < count; i++) {
    const z = near ? 1.3 + r() * 1.4 : 0.25 + r() * 0.9; // Tiefe
    const kind = Math.floor(r() * 3);
    const color = T.laub[Math.floor(r() * T.laub.length)];
    const x0 = r() * (W + 400) - 200, y0 = r() * (H + 400);
    const vy = (0.9 + r() * 1.3) * z * speed, vx = (0.4 + r() * 0.9) * z * speed;
    const ph = r() * 6.28, sw = 18 + r() * 40, rot0 = r() * 360, rs = (r() - 0.5) * 6, flip = 0.6 + r() * 2.2;
    // Böen: kumulierte Verschiebung
    let gx = 0;
    for (const g of gusts) gx += 46 * z * (1 + Math.tanh((f - g) / 10)) * 10;
    const xr = x0 + vx * f + gx + Math.sin(f * 0.035 + ph) * sw * z;
    const yr = y0 + vy * f + Math.sin(f * 0.05 + ph * 2) * 10 * z;
    const x = ((xr % (W + 400)) + (W + 400)) % (W + 400) - 200;
    const y = ((yr % (H + 400)) + (H + 400)) % (H + 400) - 200;
    const size = (near ? 70 : 34) * z;
    const blur = near ? (z - 1.3) * 3.2 : Math.max(0, (0.55 - z) * 3);
    const rx = Math.sin(f * 0.04 * flip + ph) * 65, rz = rot0 + rs * f * 0.5;
    leaves.push(
      <div key={i} style={{position: 'absolute', left: 0, top: 0, transform: `translate3d(${x}px,${y}px,0) rotateZ(${rz}deg) rotateX(${rx}deg)`, filter: blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : undefined, opacity: near ? 0.92 : 0.55 + z * 0.4}}>
        <LeafSVG kind={kind} color={color} size={size} shade={Math.abs(Math.sin((rx * Math.PI) / 180))} />
      </div>,
    );
  }
  return <div style={{position: 'absolute', inset: 0, overflow: 'hidden', opacity, pointerEvents: 'none'}}>{leaves}</div>;
};

// Laubschatten, der über das Display wandert (Licht fällt durch die Allee)
export const LeafShadows: React.FC<{w: number; h: number; seed: number; strength?: number}> = ({w, h, seed, strength = 0.2}) => {
  const f = useCurrentFrame();
  const r = rng(seed);
  const items = [];
  for (let i = 0; i < 9; i++) {
    const x0 = r() * w, y0 = r() * h, sz = 160 + r() * 260, k = Math.floor(r() * 3), vx = 0.25 + r() * 0.5, ph = r() * 6;
    const x = ((x0 + f * vx + Math.sin(f * 0.02 + ph) * 30) % (w + sz)) - sz / 2;
    items.push(
      <div key={i} style={{position: 'absolute', transform: `translate(${x}px,${y0 + Math.sin(f * 0.015 + ph) * 20}px) rotate(${ph * 60 + f * 0.1}deg)`, filter: 'blur(14px)'}}>
        <LeafSVG kind={k} color="#2a1606" size={sz} />
      </div>,
    );
  }
  return <div style={{position: 'absolute', inset: 0, overflow: 'hidden', opacity: strength, mixBlendMode: 'multiply'}}>{items}</div>;
};
