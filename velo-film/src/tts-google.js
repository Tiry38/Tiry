'use strict';
// Sprecher über Google Chirp 3 HD (sehr natürliche Stimme). Gratis bis 1 Mio. Zeichen pro Monat.
// Ein Zähler stoppt die Nutzung vor der Gratisgrenze – danach übernimmt automatisch die Offline-Stimme.
const fs = require('fs');
const https = require('https');
const { sprechtext } = require('./aussprache');

const GRENZE = 950000; // Sicherheitsabstand zur Gratisgrenze von 1.000.000 Zeichen

function zaehlerLesen(datei) { const m = new Date().toISOString().slice(0, 7); try { const z = JSON.parse(fs.readFileSync(datei, 'utf8')); return z.monat === m ? z : { monat: m, zeichen: 0 }; } catch (_) { return { monat: m, zeichen: 0 }; } }
function zaehlerPlus(datei, n) { const z = zaehlerLesen(datei); z.zeichen += n; try { fs.writeFileSync(datei, JSON.stringify(z)); } catch (_) {} return z; }

function post(url, body, headers) {
  return new Promise((res, rej) => { const u = new URL(url);
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, timeout: 60000 }, rs => {
      let d = ''; rs.setEncoding('utf8'); rs.on('data', c => { d += c; }); rs.on('end', () => { if (rs.statusCode !== 200) return rej(new Error('Google-Sprachdienst: ' + rs.statusCode + ' ' + d.slice(0, 200))); try { res(JSON.parse(d)); } catch (e) { rej(e); } }); });
    r.on('error', rej); r.on('timeout', () => r.destroy(new Error('Google-Sprachdienst antwortet nicht'))); r.end(JSON.stringify(body)); });
}

function postCurl(url, body) { // nur Entwicklung im Container: Proxy fügt dort die Zugangsdaten ein
  const { execFileSync } = require('child_process');
  const out = execFileSync('curl', ['-s', '-X', 'POST', '-H', 'Authorization: Bearer dummy', '-H', 'Content-Type: application/json', '--data-binary', '@-', url], { input: JSON.stringify(body), maxBuffer: 64 << 20 });
  const j = JSON.parse(out.toString()); if (!j.audioContent) throw new Error('Google-Sprachdienst: ' + JSON.stringify(j).slice(0, 200)); return j;
}

function wavZuFloat(buf) { // LINEAR16 mit WAV-Kopf
  let o = 12, sr = 24000, data = null;
  while (o < buf.length - 8) { const id = buf.toString('ascii', o, o + 4), len = buf.readUInt32LE(o + 4);
    if (id === 'fmt ') sr = buf.readUInt32LE(o + 12); if (id === 'data') { data = buf.subarray(o + 8, o + 8 + len); break; } o += 8 + len; }
  if (!data) throw new Error('Leere Sprachantwort');
  const n = data.length >> 1, s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = data.readInt16LE(i * 2) / 32768; return { samples: s, sr };
}

async function sprichGoogle(text, { schluessel, stimme = 'Charon', zaehlerDatei, tempo = 1.0 }) {
  const klar = sprechtext(text, 'google');
  if (zaehlerDatei) { const z = zaehlerLesen(zaehlerDatei); if (z.zeichen + klar.length > GRENZE) { const e = new Error('Gratiskontingent dieses Monats fast aufgebraucht'); e.kontingent = true; throw e; } }
  const proxy = schluessel === 'proxy';
  const url = 'https://texttospeech.googleapis.com/v1/text:synthesize' + (proxy ? '' : '?key=' + encodeURIComponent(schluessel));
  const body = { input: { text: klar }, voice: { languageCode: 'de-DE', name: 'de-DE-Chirp3-HD-' + stimme }, audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 24000, speakingRate: tempo } };
  const j = proxy ? postCurl(url, body) : await post(url, body, {});
  if (zaehlerDatei) zaehlerPlus(zaehlerDatei, klar.length);
  const { samples, sr } = wavZuFloat(Buffer.from(j.audioContent, 'base64'));
  let a = 0; while (a < samples.length && Math.abs(samples[a]) < 0.002) a++; let e = samples.length; while (e > a && Math.abs(samples[e - 1]) < 0.002) e--;
  const s = samples.subarray(Math.max(0, a - Math.round(sr * 0.03)), Math.min(samples.length, e + Math.round(sr * 0.06)));
  return { samples: s, sr, dauer: s.length / sr, text: klar, quelle: 'google' };
}

module.exports = { sprichGoogle, zaehlerLesen, GRENZE };
