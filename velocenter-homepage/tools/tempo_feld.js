#!/usr/bin/env node
/* Tempo-Wächter – echte Besucherwerte (Tiry 30.11.2026).
   Liest die anonymen Tageszähler stats/<JJJJ-MM-TT> der letzten N Tage (Standard 14) mit dem Bot-Konto
   claude@admin.velo-center.de (Passwort nur im GitHub-Secret FB_CLAUDE_PW) und summiert Ladezeit (lcp_g/m/s)
   und Bildruhe (cls_g/m/s). Ausgabe: eine JSON-Zeile {tage, lcp:{g,t}, cls:{g,t}} bzw. {fehlt:"…"}, wenn das
   Konto die Zahlen (noch) nicht lesen darf – dann urteilt der Wächter nur nach dem Labortest.
   Aufruf: node tools/tempo_feld.js [tage] */
const fs = require('fs'), path = require('path');
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'live', 'firebase.json'), 'utf8'));
const N = +process.argv[2] || 14, PW = process.env.FB_PW;
const aus = o => { console.log(JSON.stringify(o)); process.exit(0); };
(async () => {
  if (!PW) aus({ fehlt: 'kein Bot-Passwort' });
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + CFG.apiKey, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'claude@admin.velo-center.de', password: PW, returnSecureToken: true }) });
  const j = await r.json();
  if (!r.ok) aus({ fehlt: 'Anmeldung: ' + (j.error && j.error.message) });
  const base = `https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents/stats/`;
  const S = { lcp_g: 0, lcp_m: 0, lcp_s: 0, cls_g: 0, cls_m: 0, cls_s: 0 };
  let tage = 0;
  for (let i = 0; i < N; i++) {
    const d = new Date(Date.now() - i * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
    const q = await fetch(base + d, { headers: { authorization: 'Bearer ' + j.idToken } });
    if (q.status === 403) aus({ fehlt: 'keine Leserechte (Regel stats: „|| bot()“ in der Firebase-Konsole veröffentlichen)' });
    if (q.status === 404) continue;
    if (!q.ok) aus({ fehlt: 'Firestore ' + q.status });
    const f = (await q.json()).fields || {};
    tage++;
    for (const k in S) if (f[k]) S[k] += +(f[k].integerValue || f[k].doubleValue || 0);
  }
  aus({ tage, lcp: { g: S.lcp_g, t: S.lcp_g + S.lcp_m + S.lcp_s }, cls: { g: S.cls_g, t: S.cls_g + S.cls_m + S.cls_s } });
})().catch(e => aus({ fehlt: String(e.message || e) }));
