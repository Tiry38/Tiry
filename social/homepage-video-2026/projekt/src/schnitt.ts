// Schnittliste (Bilder bei 30 fps) – Takt = 90 Bilder (80 BPM, 4/4), Schnitte auf Taktanfänge
export const DUR = 1170; // 39 s
export const SC = {
  hook: [0, 90], lager: [90, 270], bald: [270, 360], signatur: [360, 540], reagiert: [540, 720],
  drei: [720, 810], treffen: [810, 900], explo: [900, 990], ende: [990, 1170],
} as const;
// Zeitpunkte in den Aufnahmen (Sekunden) – nach Sichtung der Aufnahmen festgelegt
export const CLIP = {
  showroomA: 190 / 30, // Aufnahme-Bild 190: „Bestellt · Kommt bald zu uns“ steht (Velo de Ville, bestellt)
  morphAt: 95 / 30,  // Aufnahme-Bild 285: Laub-Verwandlung der Seite beginnt
};
