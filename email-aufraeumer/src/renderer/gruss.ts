// Gruß-Erkennung für das Schreibfenster – gleiche Regel wie in der Mail-Vorlage (src/core/vorlage.ts: schonGegruesst).
// Renderer darf src/core nicht direkt einbinden (eigener Build), darum hier gespiegelt; ein Test hält beide gleich.
export function schonGegruesst(text: string): boolean {
  // nur die letzten drei Zeilen zählen – „Servus Leute,“ am Anfang ist eine Anrede, kein Abschied
  const zeilen = text.trim().split('\n').map((z) => z.trim()).filter(Boolean).slice(-3);
  return zeilen.some((z) => /^((viele|liebe|beste|herzliche|schöne|sonnige|mit (den )?(besten|freundlichen|herzlichen|lieben))\s+)?(gr[üu](ß|ss)e?n?|gruß|gruss)\b/i.test(z)
    || /^(lg|vg|mfg|bg|hg)\b/i.test(z) || /^bis (dann|bald|später|morgen|nachher|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i.test(z)
    || /^(ciao|cheers|tschüss|tschau|servus|gruß und kuss)\s*[!.,]?$/i.test(z));
}
