const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

test('Datenmodell lädt und erzwingt genau eine Mail je Empfänger und Kampagne', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(__dirname, '..', 'src', 'kern', 'schema.sql'), 'utf8'));
  const t = Date.now();
  db.prepare("INSERT INTO kontakt (adresse,adresse_norm,domain,anbieter_gruppe,quelle,quelle_datum,grundlage,angelegt,geaendert) VALUES ('Max.Muster@example.com','max.muster@example.com','example.com','rest','hand',?, 'bestandskunde_7_3_uwg',?,?)").run(t, t, t);
  db.prepare("INSERT INTO kampagne (name,kennung,typ,betreff,absender_name,absender,html_pfad,text_pfad,status,angelegt) VALUES ('Test','jan27','monat','Betreff','Velocenter Hessert','info@velo-center.de','a.html','a.txt','entwurf',?)").run(t);
  db.prepare('INSERT INTO zustellung (kampagne_id,kontakt_id,reihenfolge,geaendert) VALUES (1,1,1,?)').run(t);
  assert.throws(() => db.prepare('INSERT INTO zustellung (kampagne_id,kontakt_id,reihenfolge,geaendert) VALUES (1,1,2,?)').run(t), /UNIQUE/);
  assert.throws(() => db.prepare("INSERT INTO kontakt (adresse,adresse_norm,domain,anbieter_gruppe,quelle,quelle_datum,grundlage,angelegt,geaendert) VALUES ('x','max.muster@example.com','example.com','rest','hand',1,'keine',1,1)").run(), /UNIQUE/);
});
