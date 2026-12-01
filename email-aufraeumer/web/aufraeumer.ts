// Aufräumer-Seite der Handy-App: dieselbe Oberfläche wie am PC (src/renderer/app.ts), angetrieben vom Handy-Kern.
import * as an from './anmeldung';
import { erzeugeWebGmail } from './gmailWeb';
import { handyKern } from './aufrKern';
import type { GmailPort } from '../src/core/gmail';

const DEMO = new URLSearchParams(location.search).has('demo');
let gmail: GmailPort;
if (DEMO) {
  const { erzeugeDemo } = await import('../src/main/demo');
  const d = erzeugeDemo(); gmail = d.gmail;
  for (let i = 0; i < 24; i++) d.tropfen();
  setInterval(() => d.tropfen(), 6000);
} else {
  if (!an.token()) { location.replace('./'); throw new Error('nicht angemeldet'); }
  gmail = erzeugeWebGmail(an.token);
}
const kern = await handyKern(gmail);
(window as any).aufraeumer = { rufe: kern.rufe, auf: kern.auf };

// „Postfach“ führt zurück zur Mail-Ansicht der Handy-App (die hat Wischen, Lesen, Schreiben)
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest?.('[data-ziel="postfach"], [data-gehe="postfach"]');
  if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  void kern.sichern().then(() => location.assign(`./${DEMO ? '?demo' : ''}`));
}, true);
addEventListener('pagehide', () => void kern.sichern());

// Dieselbe Leiste unten wie im Postfach (Postfach · Ordner · Aufräumen · Suchen · Schreiben).
// Die Bereiche des Aufräumers (Übersicht, Prüfen, Absender …) stehen als Reiter oben.
{
  const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const dock = document.createElement('div');
  dock.className = 'handy-dock'; dock.setAttribute('role', 'navigation'); dock.setAttribute('aria-label', 'Hauptmenü');
  dock.innerHTML = `
    <button data-hin="">${svg('<path d="M3 6h18v12H3zM3 7l9 6 9-6"/>')}Postfach</button>
    <button data-hin="ordner">${svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>')}Ordner</button>
    <button data-hier aria-current="page">${svg('<path d="M4 6h16M7 12h10M10 18h4"/>')}Aufräumen</button>
    <button data-hin="suche">${svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>')}Suchen</button>
    <button class="schreiben" data-hin="schreiben">${svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>')}Schreiben</button>`;
  document.body.append(dock);
  dock.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
    if (b.hasAttribute('data-hier')) { document.querySelector<HTMLButtonElement>('#nav [data-ziel="cockpit"]')?.click(); scrollTo(0, 0); return; }
    const ziel = b.dataset.hin ?? '';
    void kern.sichern().then(() => location.assign(`./${DEMO ? '?demo' : ''}${ziel ? `#${ziel}` : ''}`));
  });
  // Reiter oben: „Aufräumen“ heißt dort „Übersicht“ (das Wort steht schon unten)
  const k = document.querySelector('#nav [data-ziel="cockpit"] .nav-kurz'); if (k) k.textContent = 'Übersicht';
}

await import('../src/renderer/app');
