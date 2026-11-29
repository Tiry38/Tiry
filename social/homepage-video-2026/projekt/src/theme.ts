// Design-Tokens – direkt aus dem CSS der Live-Seite www.velo-center.de (index.html) gelesen
export const T = {
  rot: '#C8102E',        // Knopf-/Markenrot der Seite (131× im CSS, .cta)
  logoRot: '#CF1A2C',    // Rot im Velocenter-Logo (SVG)
  graphit: '#1B1E25',    // Schrift/Graphit
  wein: '#6B2C5F',       // Weinrot im Überschriften-Verlauf (--grad)
  weinRot: '#9F1239',
  kupfer: '#B87333',     // Herbst-Kupfer
  papier: '#F4EFEA',     // --bg der Seite
  orange: '#F59E0B',     // „Kommt bald zu uns“ (Bestellt-Chip)
  gruen: '#22C55E',      // Verfügbar-Punkt
  laub: ['#C2571A', '#D9822B', '#E3A33B', '#9C3B16', '#B87333', '#7A8B3A', '#C9732E', '#8E2A12'],
};
export const FPS = 30;
export const s = (sec: number) => Math.round(sec * FPS);
// mulberry32 – feste Zufallszahlen (jedes Bild reproduzierbar)
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;};
};
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const easeIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
export const easeOut3 = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn2 = (t: number) => clamp(t) * clamp(t);
export type Layout = {W: number; H: number; top: number; bottom: number; feed: boolean};
