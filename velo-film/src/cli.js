'use strict';
// Kommandozeile (Entwicklung/Test): node src/cli.js V27-ID-01821436 [ausgabeOrdner]
const path = require('path');
const { erstelle } = require('./ablauf');
(async () => {
  const veloId = process.argv[2]; const aus = process.argv[3] || path.join(__dirname, '..', 'ausgabe');
  const treiber = await require('./treiber-playwright')();
  try {
    const r = await erstelle({ veloId, treiber, renderer: require('./renderer-playwright')(), ffmpeg: process.env.FFMPEG || 'ffmpeg', modellDir: path.join(__dirname, '..', 'modelle'), ausgabeDir: aus,
      sprecherCfg: (process.env.GOOGLE_TTS_KEY || process.env.GEMINI_KEY) ? { schluessel: process.env.GOOGLE_TTS_KEY || '', stimme: process.env.STIMME || 'Charon', zaehlerDatei: path.join(aus, 'google-zeichen.json'),
        gemini: process.env.GEMINI_KEY ? { schluessel: process.env.GEMINI_KEY, stimme: process.env.GEMINI_STIMME || 'de-de-csagent-3', zaehlerDatei: path.join(aus, 'gemini-anfragen.json') } : null } : null,
      melde: m => process.stdout.write(`[${Math.round(m.p * 100)}%] ${m.txt}\n`) });
    console.log('FERTIG', JSON.stringify(r));
  } catch (e) { console.error('FEHLER', e.stack || e.message); process.exitCode = 1; } finally { await treiber.ende(); }
})();
