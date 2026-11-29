import React from 'react';
import {Img, staticFile, useCurrentFrame} from 'remotion';
import {leafPoly, squarePoly} from './leafShapes';
import {LeafSVG} from './Leaves';
import {T, clamp, easeIO, easeOut3, rng} from './theme';

type Props = {
  src: string; imgW: number; imgH: number; // Zielgröße auf dem Bild (px)
  cx: number; cy: number;                    // Mitte des Ziels
  cols: number; rows: number; tiles?: [number, number][];
  from: {x: number; y: number; r: number};   // Quelle (wo das Laub herkommt)
  start: number; dur: number; seed: number; spreadToCamera?: number; finalFade?: number; hideAt?: number;
};
// Signatur: Blätter fliegen auf die Kamera zu, kippen, trudeln – und setzen sich Stück für Stück zum echten Bild zusammen.
export const Assemble: React.FC<Props> = ({src, imgW, imgH, cx, cy, cols, rows, tiles, from, start, dur, seed, spreadToCamera = 1, finalFade = 10, hideAt = 1e9}) => {
  const f = useCurrentFrame();
  if (f < start || f > hideAt + 14) return null;
  const hide = clamp((f - hideAt) / 14);
  const r = rng(seed);
  const list: [number, number][] = tiles ?? Array.from({length: cols * rows}, (_, i) => [i % cols, Math.floor(i / cols)]);
  const tw = imgW / cols, th = imgH / rows;
  const LP = [leafPoly(0), leafPoly(1), leafPoly(2)], SQ = squarePoly();
  const end = start + dur;
  const done = clamp((f - (end - 4)) / finalFade);
  const els = list.map(([c, rr], i) => {
    const kind = Math.floor(r() * 3), col = T.laub[Math.floor(r() * T.laub.length)];
    const a = r() * Math.PI * 2, d = r() * from.r;
    const sx = from.x + Math.cos(a) * d, sy = from.y + Math.sin(a) * d * 0.8;
    // Bogen zur Kamera: weit nach außen, groß (nah), dann zum Platz
    const ma = a + (r() - 0.5) * 1.2, md = (380 + r() * 520) * spreadToCamera;
    const mx = (sx + cx) / 2 + Math.cos(ma) * md, my = (sy + cy) / 2 + Math.sin(ma) * md * 0.9;
    const delay = ((c / cols) * 0.45 + (rr / rows) * 0.25 + r() * 0.3) * dur * 0.4;
    const len = dur * 0.6;
    const t = clamp((f - start - delay) / len);
    const tx = cx - imgW / 2 + c * tw + tw / 2, ty = cy - imgH / 2 + rr * th + th / 2;
    const e = easeIO(t);
    // quadratische Bezier
    const bx = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * mx + e * e * tx;
    const by = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * my + e * e * ty;
    const near = Math.sin(Math.PI * clamp(e * 1.1)) * (0.7 + r() * 1.3) * spreadToCamera; // auf die Kamera zu
    const sc = (0.55 + 0.45 * e) + near;
    const morph = easeOut3(clamp((t - 0.62) / 0.38)); // Blatt → Kachel
    const pts = SQ.map(([qx, qy], k) => {const [lx, ly] = LP[kind][k]; return `${lx + (qx - lx) * morph}% ${ly + (qy - ly) * morph}%`;}).join(',');
    const rz = (1 - morph) * ((r() - 0.5) * 540 + Math.sin(f * 0.2 + i) * 40);
    const rx = (1 - morph) * Math.sin(f * 0.17 + i * 1.3) * 70;
    const ry = (1 - morph) * Math.cos(f * 0.13 + i) * 60;
    const leafSize = Math.max(tw, th) * 1.25 * (1 - morph) + Math.max(tw, th) * morph;
    const w = morph < 1 ? leafSize : tw + 0.6, h = morph < 1 ? leafSize * (th / tw) * morph + leafSize * (1 - morph) : th + 0.6;
    const blur = Math.max(0, near - 1.2) * 2.4;
    if (t <= 0) return null;
    const glint = morph > 0 && morph < 1 ? Math.sin(Math.PI * morph) : 0;
    return (
      <div key={i} style={{position: 'absolute', left: bx - w / 2, top: by - h / 2, width: w, height: h, transform: `scale(${sc}) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg)`, clipPath: morph >= 1 ? undefined : morph > 0 ? `polygon(${pts})` : undefined, filter: blur > 0.5 ? `blur(${blur.toFixed(1)}px)` : undefined, opacity: clamp(t * 6), zIndex: Math.round(near * 10)}}>
        {morph > 0 && <div style={{position: 'absolute', inset: 0, backgroundImage: `url(${staticFile(src)})`, backgroundSize: `${imgW}px ${imgH}px`, backgroundPosition: `${-c * tw - (w - tw) / 2}px ${-rr * th - (h - th) / 2}px`, opacity: clamp(morph * 2.2)}} />}
        {morph < 0.75 && <div style={{position: 'absolute', left: -w * 0.12, top: -h * 0.12, opacity: 1 - clamp((morph - 0.2) / 0.55)}}><LeafSVG kind={kind} color={col} size={Math.max(w, h) * 1.24} shade={Math.abs(Math.sin((rx * Math.PI) / 180))} /></div>}
        <div style={{position: 'absolute', inset: 0, background: `linear-gradient(135deg, rgba(255,220,150,${0.55 * glint}), rgba(255,220,150,0) 60%)`}} />
      </div>
    );
  });
  return (
    <div style={{position: 'absolute', inset: 0, perspective: 1600, opacity: 1 - hide, transform: `translateX(${hide * hide * 700}px) rotate(${hide * 14}deg)`}}>
      {done < 1 && <div style={{position: 'absolute', inset: 0, opacity: 1 - done}}>{els}</div>}
      {done > 0 && <Img src={staticFile(src)} style={{position: 'absolute', left: cx - imgW / 2, top: cy - imgH / 2, width: imgW, height: imgH, opacity: done}} />}
    </div>
  );
};
