'use strict';
const $ = s => document.querySelector(s);
const MUSTER = /^V\d{2}-ID-\d{6,10}$/i;
let letztes = null;

async function liste() {
  const l = await window.velo.liste(); const ol = $('#liste'); ol.innerHTML = '';
  if (!l.length) { ol.innerHTML = '<div class="leer">Noch keine Filme.</div>'; return; }
  for (const f of l) {
    const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = f.name || f.id;
    const s = document.createElement('span'); s.textContent = f.id + ' · ' + new Date(f.zeit).toLocaleDateString('de-DE');
    const k = document.createElement('button'); k.textContent = f.video ? '▶' : 'Ordner'; k.title = f.video ? 'Video abspielen' : 'Ordner öffnen';
    k.addEventListener('click', () => window.velo.oeffnen(f.video || f.ordner)); li.append(b, s, k); ol.appendChild(li);
  }
}

window.velo.fortschritt(m => { $('#pz').textContent = Math.round(m.p * 100); $('#bahn').style.width = (m.p * 100) + '%'; $('#txt').textContent = m.txt; });

$('#f').addEventListener('submit', async e => {
  e.preventDefault(); const id = $('#id').value.trim().toUpperCase(); const hint = $('#hint');
  if (!MUSTER.test(id)) { hint.textContent = 'Bitte eine gültige Velo-ID eingeben, z. B. V27-ID-01821436.'; hint.className = 'hint err'; return; }
  hint.textContent = 'Läuft – das Fenster kann offen bleiben. Je nach PC 20–60 Minuten.'; hint.className = 'hint';
  $('#go').disabled = true; $('#id').disabled = true; $('#lauf').classList.add('an'); $('#fertig').classList.remove('an');
  const r = await window.velo.start(id);
  $('#go').disabled = false; $('#id').disabled = false;
  if (r.ok) { letztes = r; $('#txt').textContent = `Fertig: ${r.modell} · ${Math.round(r.dauer / 60)}:${String(Math.round(r.dauer % 60)).padStart(2, '0')} Min.` + (r.warn && r.warn.length ? ' · Hinweis: ' + r.warn.join(' ') : '');
    $('#fertig').classList.add('an'); liste(); }
  else { $('#txt').textContent = 'Abgebrochen: ' + r.fehler; hint.className = 'hint err'; hint.textContent = r.fehler; }
});
$('#abspielen').addEventListener('click', () => letztes && window.velo.oeffnen(letztes.video));
$('#zeigen').addEventListener('click', () => letztes && window.velo.zeigen(letztes.video));
$('#ordner').addEventListener('click', async () => { await window.velo.ordnerWaehlen(); liste(); });
async function sprecher() {
  const s = await window.velo.sprecher(); const st = $('#sprSt');
  const gem = s.gemAktiv && /^de-de-/.test(s.stimme); const name = gem ? ((s.stimmen.g.find(x => x[0] === s.stimme) || [])[1] || s.stimme) : s.stimme;
  st.className = 'st' + (s.aktiv || s.gemAktiv ? ' an' : '');
  st.innerHTML = '';
  const b = document.createElement('b'); b.textContent = gem ? 'Gemini-Stimme · ' + name : s.aktiv ? 'Studio-Stimme (Google) · ' + s.stimme : 'Offline-Stimme';
  st.append(b, document.createTextNode(gem ? ` · heute ${s.gemHeute} Anfragen (1 pro Film, gratis ${s.gemGrenze} am Tag)` : s.aktiv ? ` · diesen Monat ${s.zeichen.toLocaleString('de-DE')} von ${s.grenze.toLocaleString('de-DE')} Gratis-Zeichen` : ' · für die natürliche Stimme Gemini-Schlüssel eintragen'));
  $('#sprGemKey').placeholder = s.gemAktiv ? 'Gemini-Schlüssel gespeichert ✓ (nur zum Ändern neu eintragen)' : 'Gemini-Schlüssel aus AI Studio (AIza…)';
  $('#sprKey').placeholder = s.aktiv ? 'Google-Cloud-Schlüssel gespeichert ✓ (nur zum Ändern neu eintragen)' : 'Google-Cloud-Schlüssel für Ersatzstimme (AIza…)';
  const sel = $('#sprStimme'); sel.innerHTML = '';
  for (const [g, liste] of [['Gemini · sehr natürlich', s.stimmen.g], ['Google Chirp · männlich', s.stimmen.m], ['Google Chirp · weiblich', s.stimmen.w]]) { const og = document.createElement('optgroup'); og.label = g;
    for (const n of liste) { const [id, txt] = Array.isArray(n) ? n : [n, n]; const o = document.createElement('option'); o.value = id; o.textContent = txt; o.selected = id === s.stimme; og.appendChild(o); } sel.appendChild(og); }
}
$('#sprSave').addEventListener('click', async () => { const d = { stimme: $('#sprStimme').value }; const k = $('#sprKey').value.trim(), gk = $('#sprGemKey').value.trim();
  if (k) d.schluessel = k; if (gk) { d.gemSchluessel = gk; d.stimme = undefined; } const r = await window.velo.sprecherSpeichern(d);
  if (!r.ok) { $('#sprSt').textContent = r.fehler; return; } $('#sprKey').value = ''; $('#sprGemKey').value = ''; sprecher(); });
let probeAudio = null;
$('#sprProbe').addEventListener('click', async () => { const b = $('#sprProbe'); if (probeAudio) probeAudio.pause(); b.disabled = true; b.textContent = 'Lädt …';
  const r = await window.velo.stimmeProbe($('#sprStimme').value); b.disabled = false; b.textContent = '▶ Probe hören';
  if (!r.ok) { $('#sprSt').textContent = r.fehler; return; } probeAudio = new Audio('data:audio/wav;base64,' + r.wav); probeAudio.play(); sprecher(); });
$('#sprStimme').addEventListener('change', async () => { await window.velo.sprecherSpeichern({ stimme: $('#sprStimme').value }); sprecher(); });
$('#sprWeg').addEventListener('click', async () => { if (!confirm('Beide Schlüssel (Gemini und Google) wirklich entfernen?')) return; await window.velo.sprecherSpeichern({ schluessel: '', gemSchluessel: '' }); sprecher(); });
liste(); sprecher();

// Versionsanzeige oben links (+ Update-Stand)
(async () => { let v = { version: '', update: '' }; try { v = await window.velo.version(); } catch (_) {}
  const zeig = u => { $('#ver').textContent = 'Version ' + v.version + (u && u !== 'aktuell' ? ' · ' + u : ''); $('#neustart').hidden = !/bereit/.test(u || ''); };
  $('#neustart').addEventListener('click', async () => { const r = await window.velo.neustart(); if (!r.ok) $('#ver').textContent += ' · ' + r.fehler; });
  zeig(v.update); window.velo.beiUpdate && window.velo.beiUpdate(zeig); })();
