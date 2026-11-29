// Blattformen (Ahorn, Buche, Birke) in einer 100×100-Box, Stiel unten
export const LEAF_PATHS = [
  // Ahorn
  'M50 96 L50 80 C44 82 34 86 26 84 L30 74 C20 72 10 66 6 58 L18 54 C12 44 10 34 12 24 L24 32 C26 22 32 12 38 6 L44 20 C46 12 48 6 50 2 C52 6 54 12 56 20 L62 6 C68 12 74 22 76 32 L88 24 C90 34 88 44 82 54 L94 58 C90 66 80 72 70 74 L74 84 C66 86 56 82 50 80 Z',
  // Buche
  'M50 98 L50 88 C30 84 16 66 16 46 C16 26 32 8 50 2 C68 8 84 26 84 46 C84 66 70 84 50 88 Z',
  // Birke (gesägt, dreieckig)
  'M50 98 L50 86 C36 84 22 76 18 62 L22 60 L16 52 L22 48 L18 40 L26 36 L24 28 L32 26 L32 18 L40 16 L42 8 L50 2 L58 8 L60 16 L68 18 L68 26 L76 28 L74 36 L82 40 L78 48 L84 52 L78 60 L82 62 C78 76 64 84 50 86 Z',
];
export const VEINS = [
  'M50 92 L50 10 M50 60 L24 34 M50 60 L76 34 M50 70 L22 62 M50 70 L78 62',
  'M50 92 L50 8 M50 70 L28 58 M50 70 L72 58 M50 50 L26 38 M50 50 L74 38 M50 32 L34 22 M50 32 L66 22',
  'M50 92 L50 8 M50 72 L26 60 M50 72 L74 60 M50 54 L28 42 M50 54 L72 42 M50 36 L36 26 M50 36 L64 26',
];
// Umriss als 16 Punkte (für den Übergang Blatt → Kachel per clip-path)
export const leafPoly = (k: number) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2; // oben beginnen
    const c = Math.cos(a), sn = Math.sin(a);
    // spitz oben und unten, bauchig in der Mitte
    let rx = 0.36 * Math.pow(Math.abs(c), 0.8) + 0.02, ry = 0.48;
    if (k === 0) rx += 0.06 * Math.abs(Math.sin(a * 3));
    pts.push([50 + c * rx * 100, 50 + sn * ry * 100 * (sn > 0 ? 0.95 : 1)]);
  }
  return pts;
};
export const squarePoly = () => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const c = Math.cos(a), sn = Math.sin(a);
    const m = Math.max(Math.abs(c), Math.abs(sn));
    pts.push([50 + (c / m) * 50, 50 + (sn / m) * 50]);
  }
  return pts;
};
