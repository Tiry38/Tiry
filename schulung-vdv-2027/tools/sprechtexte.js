// Erzeugt build/sprech.json: je Szene und Beat der Anzeige-Text und der Sprechtext für Google Chirp 3 HD (Charon).
// Grundlage: Aussprache-Liste aus velo-film/src/aussprache.js (Modus "google") + Ergänzungen aus der Velo-Film-Sitzung und diesem Film.
const fs = require('fs'), path = require('path');
const { sprechtext, eigenesLexikon } = require('../../velo-film/src/aussprache.js');
global.window = {}; eval(fs.readFileSync(path.join(__dirname, '..', 'drehbuch.js'), 'utf8')); const DB = window.DREHBUCH;
const EIGEN = JSON.parse(fs.readFileSync(path.join(__dirname, 'lexikon.json'), 'utf8'));
eigenesLexikon(EIGEN.map(([a, b]) => [a, b]));
const out = [];
for (const s of DB.szenen) s.sprich.forEach((t, i) => out.push({ id: s.id, beat: i, anzeige: t, sprech: sprechtext(t, 'google'), pause: (s.pausen || {})[i] || 0 }));
fs.mkdirSync(path.join(__dirname, '..', 'build'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'build', 'sprech.json'), JSON.stringify(out, null, 1));
const w = out.reduce((n, x) => n + x.sprech.split(/\s+/).length, 0);
console.log(out.length, 'Abschnitte,', w, 'Wörter, ca.', (w / 2.0 / 60).toFixed(1), 'Min. Sprache');
if (process.argv[2]) for (const x of out) if (x.anzeige !== x.sprech) console.log('•', x.sprech);
