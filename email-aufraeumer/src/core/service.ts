// Hintergrunddienst: neue Mails über history.list, Nachholen, Altbestand, Lernen, Gmail-Filter-Export.
import { Ereignisse } from './emitter';
import type { Aktion, Entscheidung, Kategorie, Mail, Regel, Signale } from './types';
import { KATEGORIE_NAME, KATEGORIEN } from './types';
import type { GmailPort } from './gmail';
import { HistoryZuAlt } from './gmail';
import type { Speicher } from './db';
import { Ausfuehrer, planeAktionen, LABEL_PREFIX, type Plan } from './actions';
import { ordneEin, beschreibeBedingung, type KiPort } from './pipeline';
import { ermittleSignale } from './signals';
import { parseAdressListe } from './headers';
import { abmelden, type HttpPost } from './unsubscribe';
import { kiBudget } from './ai';
import { standardEinstellungen, trockenlaufRestTage } from './settings';
import { ordnerBasis, ordnerName } from './ordner';
import { zeitkritisch, beleg, maschinenAbsender, versandOderBestellung, VERSAND_REGEL_WOERTER } from './bereich';
import { standNachricht, standLesen, zielVon, fachVon, aktiv, STAND_BETREFF, HANDY_STAND_BETREFF, type Stand } from './stand';
import { pcExport, pcFingerabdruck, handyImport, datenNachricht, PC_DATEN, HANDY_DATEN, type HandyDaten } from './abgleich';
import type { Schutz } from './types';
import * as gedaechtnis from './gedaechtnis';
import type { PostAktion } from './postfach';
import { parseAdresse } from './headers';
import { istVelocenter, velocenterArt, vcOrdner, gleicheAusgabe } from './velocenter';
import { zerlegeVoll } from './mime';

export type DienstStatus = 'nicht_angemeldet' | 'startet' | 'trockenlauf' | 'laeuft' | 'fehler' | 'angehalten';

const NACHHOL_TAGE = 14;
const KONTAKTE_ALLE_MS = 24 * 3600_000;
const MUELL: Kategorie[] = ['werbung', 'newsletter', 'spam', 'phishing', 'benachrichtigung'];

export interface DienstOptionen {
  gmail: GmailPort;
  db: Speicher;
  ki?: KiPort | null;
  post?: HttpPost;
  jetzt?: () => number;
}


export class Aufraeumer extends Ereignisse {
  readonly db: Speicher;
  private gmail: GmailPort;
  private ki: KiPort | null;
  private aus: Ausfuehrer;
  private post?: HttpPost;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private laeuftGerade = false;
  private jetzt: () => number;
  status: DienstStatus = 'startet';
  fehler: string | null = null;
  letzterLauf: number | null = null;
  email = '';
  altbestand: {
    phase: 'leer' | 'vorschau' | 'bereit' | 'laeuft' | 'fertig'; gesamt: number; erledigt: number; zaehler: Partial<Record<Kategorie, number>>;
    durchlauf: string | null; beispiele: Array<{ absender: string; betreff: string; kategorie: Kategorie }>;
    ziele: { papierkorb: number; archiv: number; bleibt: number; pruefen: number; ordner: number }; freiBytes: number;
    ordner: Array<{ name: string; anzahl: number }>;
    geschafft?: { papierkorb: number; archiv: number; ordner: number; freiBytes: number };
  } = { phase: 'leer', gesamt: 0, erledigt: 0, zaehler: {}, durchlauf: null, beispiele: [], ziele: { papierkorb: 0, archiv: 0, bleibt: 0, pruefen: 0, ordner: 0 }, freiBytes: 0, ordner: [] };
  private altIds: string[] = [];
  /** Mails je Firma aus der Altbestand-Vorschau – damit schon beim ersten Aufräumen Ordner entstehen. */
  private altZaehler = new Map<string, number>();

  constructor(o: DienstOptionen) {
    super();
    this.gmail = o.gmail; this.db = o.db;
    // jede Abfrage bei Google merkt sich die Absender – spätere Läufe brauchen sie nicht nochmal
    { const g = this.gmail, orig = g.holeMetadaten.bind(g); const db = this.db;
      g.holeMetadaten = async (ids: string[]) => { const m = await orig(ids); try { db.kopfMerken(m); } catch { /* egal */ } return m; }; } this.ki = o.ki ?? null; this.post = o.post;
    // Live-Abgleich: jede Änderung gleich fürs andere Gerät ablegen
    for (const k of ['aktion', 'einordnen', 'entruempeln', 'altbestand']) this.on(k, () => this.standBald());
    this.jetzt = o.jetzt ?? Date.now;
    if (!this.db.get('einstellungen', null)) this.db.set('einstellungen', standardEinstellungen(this.jetzt()));
    // Tiry's Mails ist live: alte Standard-Einstellung (60 s) einmalig auf 5 s umstellen
    // Tirys Geschäft: eigene Adressen nie wegräumen (Weiße Liste) – bleiben immer im Posteingang
    if (!this.db.get('weissGeschaeft', false)) {
      for (const d of ['velo-center.de', 'velocenter-hessert.de']) this.db.regelMerken('weiss', 'domain', d, null, this.jetzt());
      this.db.set('weissGeschaeft', true);
    }
    // Velocenter-Mails, die über Dienste wie rapidmail kommen (andere Absender-Adresse): am Namen erkennen – Schutzwort
    if (!this.db.get('schutzVelocenter', false)) {
      const e = this.db.einstellungen();
      const neu = ['Velocenter', 'velo-center'].filter((w) => !e.schutzwoerter.some((x) => x.toLowerCase() === w.toLowerCase()));
      if (neu.length) this.db.speichereEinstellungen({ schutzwoerter: [...e.schutzwoerter, ...neu] });
      this.db.set('schutzVelocenter', true);
    }
    // Tirys Wunsch: alles bleibt im Posteingang (außer Werbung/Newsletter/Spam) – verschieben macht er selbst
    // Apple-/HEY-Muster: Benachrichtigungen gehören zu „Updates“ (raus aus dem Posteingang; Zeitkritisches bleibt)
    // Kleinanzeigen-Anfragen standen fälschlich als „Betrug“ in „Du entscheidest“ → raus da, sie bleiben im Posteingang
    if (!this.db.get('kleinanzeigen1', false)) {
      for (const p of this.db.zuPruefen()) if (/@(mail\.)?(ebay-)?kleinanzeigen\.de$/.test(p.absender)) this.db.pruefenErledigt(p.mailId, this.jetzt());
      this.db.set('kleinanzeigen1', true);
    }
    if (!this.db.get('apfelMuster1', false)) {
      const a = this.db.einstellungen().aktionen;
      if (!a.benachrichtigung.includes('archivieren')) this.db.speichereEinstellungen({ aktionen: { ...a, benachrichtigung: [...new Set([...a.benachrichtigung, 'label', 'archivieren'])] as any } });
      this.db.set('apfelMuster1', true);
    }
    // Tirys Wunsch (29.11.2026): Werbung in den Papierkorb (Spam/Betrug sowieso); Versand/Bestellungen bleiben im Posteingang
    if (!this.db.get('werbungPapierkorb1', false)) {
      const a = this.db.einstellungen().aktionen;
      this.db.speichereEinstellungen({ aktionen: { ...a, werbung: ['papierkorb', 'abmelden'] } });
      this.db.set('werbungPapierkorb1', true);
    }
    if (!this.db.get('kein AutoEinordnen', false)) { this.db.speichereEinstellungen({ gelesenEinordnen: false }); this.db.set('kein AutoEinordnen', true); }
    if (!this.db.get('migrationLive', false)) {
      if (this.db.einstellungen().intervallSek === 60) this.db.speichereEinstellungen({ intervallSek: 5 });
      this.db.set('migrationLive', true);
    }
    this.aus = new Ausfuehrer(this.gmail, this.db, { eigeneAdresse: () => this.email, post: this.post, log: (s) => this.log(s) });
  }

  log(s: string) { this.emit('log', `${new Date(this.jetzt()).toISOString()} ${s}`); }
  private setStatus(s: DienstStatus, fehler: string | null = null) {
    this.status = s; this.fehler = fehler; this.emit('status', this.statusInfo());
  }
  statusInfo() {
    const e = this.db.einstellungen();
    return { status: this.status, fehler: this.fehler, letzterLauf: this.letzterLauf, email: this.email, trockenlauf: e.trockenlauf,
      trockenlaufRestTage: trockenlaufRestTage(e, this.jetzt()), intervallSek: e.intervallSek, quote: this.db.quoteHeute() };
  }

  // ---------------- Start / Schleife ----------------
  async starten() {
    this.gestoppt = false;
    this.setStatus('startet');
    try {
      const p = await this.gmail.profil();
      this.email = p.email;
      if (!this.db.get<string | null>('historyId', null)) this.db.set('historyId', p.historyId);
      await this.tick(); // holt zuerst die Kontakte, dann verpasste Mails
      // einmalig nach dem Update: alte Ordner-Regeln umstellen und verpasste neue Mails zurück in den Posteingang
      if (!this.ohneGmailRegeln && !this.db.einstellungen().trockenlauf) void this.ordnerFilterUmstellen().catch((e) => this.log(`Umstellen: ${(e as Error).message}`));
      void this.kleinanzeigenZurueck().catch((e) => this.log(`Kleinanzeigen zurückholen: ${(e as Error).message}`));
      void this.geschaeftZurueck().catch((e) => this.log(`Geschäftsmails zurückholen: ${(e as Error).message}`));
      if (!this.ohneGmailRegeln) setTimeout(() => void this.werbungNachpruefen().catch((e) => this.log(`Nachprüfung: ${(e as Error).message}`)), 60_000);
    } catch (err) {
      this.setStatus('fehler', (err as Error).message);
    }
    if (!this.gestoppt) this.planeNaechsten();
  }

  /** Anhalten wirkt auch während eines laufenden Durchgangs: danach wird nichts neu geplant. */
  private gestoppt = false;
  stoppen() { this.gestoppt = true; if (this.timer) clearTimeout(this.timer); this.timer = null; this.setStatus('angehalten'); }

  private planeNaechsten() {
    if (this.gestoppt) return;
    if (this.timer) clearTimeout(this.timer);
    const sek = Math.max(3, this.db.einstellungen().intervallSek);
    this.timer = setTimeout(async () => {
      await this.tick();
      if (this.gestoppt) return;
      // alle 30 Minuten: leere Ordner weg (Tirys Wunsch)
      if (this.jetzt() - this.db.get<number>('leereOrdnerZeit', 0) > 30 * 60_000) { this.db.set('leereOrdnerZeit', this.jetzt()); void this.leereOrdnerLoeschen().catch((e) => this.log(`Leere Ordner: ${(e as Error).message}`)); }
      this.planeNaechsten();
    }, sek * 1000);
    this.timer.unref?.();
  }

  /** Sofort prüfen (z. B. nach Änderung des Intervalls). */
  neuPlanen() { if (this.timer && !this.gestoppt) this.planeNaechsten(); }

  /** Ein Durchgang: neue Mails seit der gespeicherten historyId einordnen. */
  async tick(): Promise<number> {
    if (this.laeuftGerade) return 0;
    this.laeuftGerade = true;
    const warGestoppt = this.gestoppt; // wurde erst WÄHREND dieses Durchgangs angehalten → Status „angehalten“ nicht überschreiben
    const durchlauf = `lauf-${new Date(this.jetzt()).toISOString()}`;
    let anzahl = 0;
    try {
      // Sicherheitsregel 3: ohne aktuelle Kontaktliste wird nichts eingeordnet
      if (this.jetzt() - this.db.get<number>('kontakteStand', 0) > KONTAKTE_ALLE_MS) await this.kontakteAktualisieren();
      let start = this.db.get<string | null>('historyId', null);
      if (!start) { start = (await this.gmail.profil()).historyId; this.db.set('historyId', start); }
      let ids: string[] = [];
      try {
        let token: string | undefined; let neueHistory = start; let geaendert = false;
        do {
          const r = await this.gmail.history(start, token);
          ids.push(...r.neueIds); neueHistory = r.historyId; token = r.nextPageToken; geaendert ||= !!r.geaendert;
        } while (token);
        if (geaendert) this.emit('postfach', { neu: ids.length });
        anzahl = await this.verarbeiteIds(ids, durchlauf);
        this.db.set('historyId', neueHistory);
      } catch (err) {
        if (!(err instanceof HistoryZuAlt)) throw err;
        this.log(`historyId zu alt – durchsuche die letzten ${NACHHOL_TAGE} Tage neu.`);
        const profil = await this.gmail.profil();
        ids = await this.alleIds(`newer_than:${NACHHOL_TAGE}d -in:sent -in:drafts -in:chats`);
        anzahl = await this.verarbeiteIds(ids, durchlauf);
        this.db.set('historyId', profil.historyId);
      }
      this.letzterLauf = this.jetzt();
      if (warGestoppt || !this.gestoppt) this.setStatus(this.db.einstellungen().trockenlauf ? 'trockenlauf' : 'laeuft');
      // Abgleich mit dem Handy (nur am PC): alle 2 Min. Handy-Änderungen holen, alle 5 Min. eigene Daten ablegen
      if (!this.ohneGmailRegeln && this.jetzt() - this.db.get<number>('abgleichZeit', 0) > 2 * 60_000) { this.db.set('abgleichZeit', this.jetzt()); void this.abgleichPc().catch((e) => this.log(`Abgleich mit dem Handy: ${(e as Error).message}`)); }
      // Alle 15 Minuten: gelesene Mails einordnen (wenn Tiry das eingeschaltet hat)
      if (this.db.einstellungen().gelesenEinordnen && !this.db.einstellungen().trockenlauf && this.jetzt() - this.db.get<number>('einordnenZeit', 0) > 15 * 60_000) {
        this.db.set('einordnenZeit', this.jetzt()); void this.gelesenNachEinordnen().catch((e) => this.log(`Einordnen: ${(e as Error).message}`));
      }
      // Alle 3 Stunden (Handy: 6): Ordner-Gedächtnis aus den Ordnern in Gmail auffrischen – zählt auch, was am Handy/in Gmail verschoben wurde
      // Versuchszeit zählt (nicht erst der Erfolg) – sonst würde ein Fehlschlag (Google bremst) jede 5 s neu starten
      const seitScan = this.jetzt() - Math.max(this.gedaechtnisLesen().scan, this.db.get<number>('gedaechtnisVersuch', 0));
      if (seitScan > (this.ohneGmailRegeln ? 6 : 3) * 3600_000 && !this.gedaechtnisLaeuft) {
        this.gedaechtnisLaeuft = true; this.db.set('gedaechtnisVersuch', this.jetzt());
        void this.gedaechtnisAbgleich().catch((err) => this.log(`Ordner-Gedächtnis: ${(err as Error).message}`)).finally(() => { this.gedaechtnisLaeuft = false; });
      }
      // Alle 2 Minuten: Stand für die Handy-App in Gmail ablegen
      if (!this.ohneGmailRegeln && this.jetzt() - this.db.get<number>('standZeit', 0) > 2 * 60_000) { this.db.set('standZeit', this.jetzt()); void this.standSchreiben().catch((e) => this.log(`Stand fürs Handy: ${(e as Error).message}`)); }
      // Alle 30 Minuten: neue Gmail-Filter nachtragen, damit Google auch ohne PC aufräumt (einmal fragen, danach still)
      const einst = this.db.einstellungen();
      if (!einst.trockenlauf && this.jetzt() - this.db.get<number>('filterStand', 0) > 30 * 60_000) {
        this.db.set('filterStand', this.jetzt());
        if (einst.filterExportFreigegeben || !this.db.get<boolean>('filterGefragt', false)) {
          if (!einst.filterExportFreigegeben) this.db.set('filterGefragt', true);
          void this.filterExport().catch(() => {});
        }
      }
    } catch (err) {
      this.log(`Fehler im Durchlauf: ${(err as Error).message}`);
      this.setStatus('fehler', (err as Error).message);
    } finally {
      this.laeuftGerade = false;
    }
    return anzahl;
  }

  /** Wie lange Google uns gerade noch bremst (ms, 0 = gar nicht) – für ehrliche Anzeigen. */
  googleBremse(): number { const b = this.gmail.bremseBis?.() ?? 0; return b ? Math.max(0, b - Date.now()) : 0; }

  private async alleIds(q: string, grenze = 100_000, gefunden?: (n: number) => void): Promise<string[]> {
    const ids: string[] = []; let token: string | undefined;
    do { const r = await this.gmail.liste(q, token, 500); ids.push(...r.ids); token = r.nextPageToken; gefunden?.(ids.length); } while (token && ids.length < grenze);
    return ids;
  }

  private async verarbeiteIds(ids: string[], durchlauf: string): Promise<number> {
    const offen = [...new Set(ids)].filter((id) => !this.db.istVerarbeitet(id));
    let n = 0;
    for (let i = 0; i < offen.length; i += 50) {
      const mails = await this.gmail.holeMetadaten(offen.slice(i, i + 50));
      for (const m of mails) { if (await this.verarbeite(m, durchlauf)) n++; }
    }
    return n;
  }

  /** Kernablauf für eine Mail. true = eingeordnet. */
  /** still = Teil eines Massenlaufs (Nachprüfung): keine Einzelmeldung an die Oberfläche. Gilt nur für DIESEN Aufruf. */
  async verarbeite(mail: Mail, durchlauf: string, still = false): Promise<boolean> {
    if (this.db.istVerarbeitet(mail.id)) return false;
    const lbl = new Set(mail.labelIds);
    if (lbl.has('SENT') || lbl.has('DRAFT') || lbl.has('CHAT')) { this.db.markiereVerarbeitet(mail.id, this.jetzt()); return false; }

    // Schon von einem exportierten Gmail-Filter in den Papierkorb gelegt (lief auf Googles Servern)
    if (lbl.has('TRASH')) {
      this.verbucheGmailFilter(mail, durchlauf);
      this.db.markiereVerarbeitet(mail.id, this.jetzt());
      return false;
    }

    const e = this.db.einstellungen();
    const budget = kiBudget(() => this.db.get('kiVerbrauch', { ausgegebenUsd: 0, monat: '' }), (v) => this.db.set('kiVerbrauch', v),
      () => this.db.einstellungen().kiBudgetEuro, () => this.db.einstellungen().kiUsdProEuro);
    const { signale: s, schutz, entscheidung } = await ordneEin(mail, {
      einstellungen: e, regeln: this.db.regeln(), ki: this.ki, kiBudget: budget,
      istKontakt: (a) => this.db.istKontakt(a), historie: (a) => this.db.absenderHistorie(a),
    });
    const zeit = this.jetzt();
    if (s.absender) {
      this.db.absenderZaehlen({ adresse: s.absender, domain: s.domain, name: s.anzeigename || s.absender, gelesen: !lbl.has('UNREAD'),
        zeit: mail.internalDate || zeit, kategorie: entscheidung.kategorie, listUnsub: s.listUnsubscribe ? JSON.stringify(s.listUnsubscribe) : null });
    }

    let id: number;
    // Velocenter Hessert: feste Ordner (Abrechnungen / Zeiten / Velocenter) – Tirys Wunsch, geht vor allem anderen
    if (istVelocenter(s.absender)) {
      const vc = await this.velocenterEinordnen(mail, s, entscheidung, durchlauf, e.trockenlauf, zeit);
      if (vc !== null) { this.db.markiereVerarbeitet(mail.id, zeit); if (!still) this.emit('aktion', this.db.eintrag(vc)); return true; }
    }
    const ordner = this.ordnerFuer(mail, s, schutz, entscheidung);
    // Ordner-Gedächtnis: Tiry hat solche Mails schon selbst in einen Ordner gelegt → genauso machen
    const gelernt = await this.gelernterOrdner(mail, s, schutz, entscheidung);
    if (gelernt) {
      const text = `${s.betreff} ${mail.snippet}`;
      // Kontakte (Leute, denen Tiry schreibt) werden nie aus dem Posteingang geräumt – nur das Ordner-Etikett
      const kontakt = !!s.absender && this.db.istKontakt(s.absender);
      // Firma mit eigenem Ordner: neue Mails bleiben bis „Alles einordnen“ im Posteingang (Tirys Regel) – nur Werbung/Newsletter dürfen gleich raus
      const firmenOrdner = !!ordner || this.ordnerListe().some((o) => o.name === gelernt.ordner);
      const firmaBleibt = firmenOrdner && !['werbung', 'newsletter'].includes(entscheidung.kategorie);
      const bleibt = kontakt || firmaBleibt || Aufraeumer.bleibtImPosteingang(text);
      const plan: Plan = { aktionen: ['label'], add: [gelernt.ordner], remove: [], papierkorb: false, abmelden: false };
      if (!bleibt && mail.labelIds.includes('INBOX')) { plan.remove.push('INBOX'); plan.aktionen.push('archivieren'); }
      const grund = `${gelernt.grund} Sicherheit ${Math.round(gelernt.sicherheit * 100)} %.${bleibt ? ` Bleibt trotzdem im Posteingang (${kontakt ? 'jemand, dem du schreibst' : firmaBleibt ? 'neue Firmen-Mails bleiben bis „Alles einordnen“' : 'Versand, Bestellung oder Zeitkritisches räumst du selbst weg'}) – nur mit Ordner-Etikett.` : ''}`;
      id = await this.aus.ausfuehren(mail, s, { ...entscheidung, begruendung: grund }, plan, { durchlauf, trocken: e.trockenlauf, zeit });
      this.db.markiereVerarbeitet(mail.id, zeit);
      if (!still) this.emit('aktion', this.db.eintrag(id));
      return true;
    }
    // Belege (Bestellung, Versand, Rechnung …) → Etikett „Belege“. Versand/Bestellung bleiben im Posteingang (Tirys Wunsch).
    // Nicht bei Kontakten, Stern, Weißer Liste, Freemail-Absendern (Menschen) und nicht bei Zeitkritischem.
    const text = `${s.betreff} ${mail.snippet}`;
    const nurSchutzwort = !schutz.geschuetzt || /^Schutzwort/.test(schutz.grund ?? '');
    // bei „persönlich/wichtig“ nur, wenn eindeutig ein Automat schreibt (no-reply, versand@ …) – nie ein Mensch mit Firmenadresse
    const automat = s.bulk || !!s.listUnsubscribe || !!s.massenversand || maschinenAbsender(s.absender);
    const belegWort = !s.freemail && nurSchutzwort && !zeitkritisch(text)
      && (entscheidung.kategorie === 'benachrichtigung' || (['wichtig', 'persoenlich'].includes(entscheidung.kategorie) && automat)) ? beleg(text) : null;
    if (belegWort) {
      const plan: Plan = { aktionen: ['label'], add: [`${LABEL_PREFIX}/Belege`, ...(ordner ? [ordner.name] : [])], remove: [], papierkorb: false, abmelden: false };
      // Neue Mail einer Firma mit eigenem Ordner: nur Etiketten, bleibt im Posteingang bis „Alles einordnen“ (Tirys Wunsch)
      const bleibt = !!ordner || !!versandOderBestellung(text) || /bestell|versand|versend|lieferung|zustellung|sendung|paket|order|shipped|delivery/.test(belegWort);
      if (!bleibt && mail.labelIds.includes('INBOX')) { plan.remove.push('INBOX'); plan.aktionen.push('archivieren'); }
      const versandArt = !!versandOderBestellung(text) || /bestell|versand|versend|lieferung|zustellung|sendung|paket|order|shipped|delivery/.test(belegWort);
      const grund = versandArt
        ? `Versand/Bestellung („${belegWort}“) → Etikett „Belege“${ordner ? ` und „${ordner.name}“` : ''}. Bleibt im Posteingang – Tiry verschiebt oder löscht selbst.`
        : ordner
          ? `Beleg („${belegWort}“) → Etiketten „Belege“ und „${ordner.name}“. Bleibt im Posteingang, bis du „Alles einordnen“ drückst.`
          : `Beleg („${belegWort}“) → Ordner „Belege“ – wie bei Apple Mail und HEY. Bleibt erhalten, nur raus aus dem Posteingang.`;
      id = await this.aus.ausfuehren(mail, s, { ...entscheidung, kategorie: 'benachrichtigung', begruendung: grund }, plan, { durchlauf, trocken: e.trockenlauf, zeit });
      this.db.markiereVerarbeitet(mail.id, zeit);
      if (!still) this.emit('aktion', this.db.eintrag(id));
      return true;
    }
    if (ordner && (schutz.geschuetzt || !this.plan(mail, s, entscheidung).papierkorb)) {
      // Firmen-Ordner: auch Bestellungen/Rechnungen (Tirys Wunsch) – nur verschieben, nie löschen
      const plan = this.mitOrdner(schutz.geschuetzt ? null : this.plan(mail, s, entscheidung), mail, ordner.name, true, entscheidung.kategorie);
      const grund = `${entscheidung.begruendung} Kommt in den Ordner „${ordner.name}“ (${ordner.anzahl} Mails von dieser Firma).`;
      id = await this.aus.ausfuehren(mail, s, { ...entscheidung, begruendung: grund }, plan, { durchlauf, trocken: e.trockenlauf, zeit });
    } else if (schutz.geschuetzt) {
      id = this.db.protokolliere({ zeit, durchlauf, mailId: mail.id, absender: s.absender, betreff: s.betreff, kategorie: entscheidung.kategorie,
        sicherheit: 100, stufe: 'schutz', begruendung: entscheidung.begruendung, aktionen: ['behalten'], trocken: e.trockenlauf,
        vorherLabels: mail.labelIds, nachherLabels: mail.labelIds, status: 'geschuetzt', hinweis: null });
    } else {
      const plan = this.plan(mail, s, entscheidung);
      const nurBehalten = plan.aktionen.length === 1 && plan.aktionen[0] === 'behalten';
      if (!nurBehalten && entscheidung.sicherheit < e.schwelle) {
        this.db.zuPruefenMerken({ mailId: mail.id, zeit, absender: s.absender, name: s.anzeigename, betreff: s.betreff, snippet: mail.snippet,
          kategorie: entscheidung.kategorie, sicherheit: entscheidung.sicherheit, begruendung: entscheidung.begruendung });
        id = this.db.protokolliere({ zeit, durchlauf, mailId: mail.id, absender: s.absender, betreff: s.betreff, kategorie: entscheidung.kategorie,
          sicherheit: entscheidung.sicherheit, stufe: entscheidung.stufe, begruendung: entscheidung.begruendung, aktionen: ['behalten'],
          trocken: e.trockenlauf, vorherLabels: mail.labelIds, nachherLabels: mail.labelIds, status: 'zu_pruefen',
          hinweis: `Sicherheit ${Math.round(entscheidung.sicherheit)} % liegt unter der Schwelle ${e.schwelle} % – wartet auf Tiry.` });
      } else {
        id = await this.aus.ausfuehren(mail, s, entscheidung, plan, { durchlauf, trocken: e.trockenlauf, zeit });
      }
    }
    this.db.markiereVerarbeitet(mail.id, zeit);
    if (!still) this.emit('aktion', this.db.eintrag(id)); // Massenläufe melden nur am Ende einmal (sonst hängt die Oberfläche)
    return true;
  }
  // ---------------- Ordner-Gedächtnis (lernt aus Tirys Verschieben) ----------------
  private gedaechtnisLesen(): gedaechtnis.Gedaechtnis { return this.db.get<gedaechtnis.Gedaechtnis>('ordnerGedaechtnis', gedaechtnis.leer()); }
  private gedaechtnisSchreiben(g: gedaechtnis.Gedaechtnis) { this.db.set('ordnerGedaechtnis', g); }
  private labelZeit = 0; private labelListe: Array<{ id: string; name: string }> = [];
  /** Labels höchstens alle 5 Minuten neu holen (1 Einheit, aber bei vielen Mails sonst viele Abfragen). */
  private async labelsKurz(): Promise<Array<{ id: string; name: string }>> {
    if (this.jetzt() - this.labelZeit > 5 * 60_000 || !this.labelListe.length) { this.labelListe = await this.gmail.labels(); this.labelZeit = this.jetzt(); }
    return this.labelListe;
  }
  /** Eigene Ordner (keine System-Labels, nicht die Etiketten des Aufräumers). */
  private eigenerOrdner(l: { id: string; name: string }) { return l.id.startsWith('Label_') && !l.name.startsWith(LABEL_PREFIX); }

  /** Merkmale einer Mail fürs Gedächtnis: Adresse, Firma (nicht bei privaten Anbietern wie gmail.com), Betreff. */
  static merkmale(mail: Mail): gedaechtnis.MailMerkmale {
    const absender = parseAdresse(mail.headers['from'] ?? '').adresse.toLowerCase();
    return { absender, domain: ordnerBasis(absender.split('@')[1] ?? '') ?? '', betreff: mail.headers['subject'] ?? '' };
  }

  /** Was sagt das Gedächtnis zu dieser Mail? Nie bei Spam/Betrug, Stern oder Weißer Liste; nur in Ordner, die es noch gibt. */
  /** Velocenter-Mail in ihren festen Ordner; bei einem neuen Newsletter ältere Fassungen derselben Ausgabe in den Papierkorb. */
  private async velocenterEinordnen(mail: Mail, s: Signale, e: Entscheidung, durchlauf: string, trocken: boolean, zeit: number): Promise<number | null> {
    let dateien: string[] = [];
    try { dateien = zerlegeVoll(await this.gmail.holeVoll(mail.id)).anhaenge.filter((a) => !a.inline).map((a) => a.name); } catch { /* ohne Anhangnamen weiter */ }
    const art = velocenterArt(s.absender, s.betreff, dateien);
    if (!art) return null;
    const ziel = vcOrdner(art);
    const plan: Plan = { aktionen: ['label'], add: [ziel], remove: [], papierkorb: false, abmelden: false };
    if (mail.labelIds.includes('INBOX')) { plan.remove.push('INBOX'); plan.aktionen.push('archivieren'); }
    let weg = 0;
    if (art === 'newsletter' && !trocken) {
      // ältere Fassungen derselben Ausgabe (gleicher Betreff, vom Velocenter, ohne Stern) → Papierkorb
      try {
        const lid = await this.aus.labelId(ziel);
        const r = await this.gmail.listeOrdner(lid, '-is:starred', undefined, 50);
        const andere = (await this.gmail.holeMetadaten(r.ids.filter((x) => x !== mail.id)))
          .filter((m) => m.internalDate <= mail.internalDate && gleicheAusgabe(m.headers.subject ?? '', s.betreff)
            && istVelocenter((m.headers.from ?? '').match(/<([^>]+)>/)?.[1] ?? (m.headers.from ?? '')));
        for (const m of andere) { await this.gmail.trash(m.id); weg++; }
      } catch (err) { this.log(`Velocenter-Newsletter: ältere Fassungen nicht entfernt (${(err as Error).message})`); }
    }
    const grund = art === 'abrechnung' ? `Lohnabrechnung vom Velocenter → Ordner „${ziel}“.`
      : art === 'zeit' ? `Arbeitszeit-Auszug vom Velocenter → Ordner „${ziel}“.`
      : art === 'newsletter' ? `Velocenter-Newsletter → Ordner „${ziel}“.${weg ? ` ${weg} ältere Fassung${weg > 1 ? 'en' : ''} derselben Ausgabe in den Papierkorb gelegt (30 Tage zurückholbar).` : ''}`
      : `Mail vom Velocenter → Ordner „${ziel}“.`;
    return this.aus.ausfuehren(mail, s, { ...e, begruendung: grund }, plan, { durchlauf, trocken, zeit });
  }

  private async gelernterOrdner(mail: Mail, s: Signale, schutz: Schutz, e: Entscheidung): Promise<gedaechtnis.Vorschlag | null> {
    if (e.kategorie === 'spam' || e.kategorie === 'phishing' || s.phishingMerkmale.length) return null;
    if (mail.labelIds.includes('STARRED') || /^Weiße Liste/.test(schutz.grund ?? '')) return null;
    const g = this.gedaechtnisLesen();
    if (!Object.keys(g.absender).length && !Object.keys(g.domain).length) return null;
    const v = gedaechtnis.vorschlag(g, { absender: s.absender, domain: ordnerBasis(s.domain) ?? '', betreff: s.betreff }, this.jetzt());
    if (!v) return null;
    let labels: Array<{ id: string; name: string }> = [];
    try { labels = await this.labelsKurz(); } catch { return null; }
    const l = labels.find((x) => x.name === v.ordner);
    if (!l || mail.labelIds.includes(l.id)) return null; // Ordner gelöscht (nicht neu anlegen) oder schon drin
    return v;
  }

  /** Tiry hat im Postfach Mails verschoben: daraus lernen. In einen Ordner = Beispiel, aus einem Ordner zurück = Gegenbeispiel. */
  async lerneAusAktion(vorher: Mail[], a: PostAktion) {
    if (typeof a !== 'object' && a !== 'posteingang') return;
    let labels: Array<{ id: string; name: string }>;
    try { labels = await this.labelsKurz(); } catch { return; }
    const name = (id: string) => labels.find((l) => l.id === id);
    const g = this.gedaechtnisLesen(), jetzt = this.jetzt();
    let n = 0;
    for (const m of vorher) {
      const mm = Aufraeumer.merkmale(m);
      if (!mm.absender || mm.absender === this.email.toLowerCase()) continue;
      const merke = (ordner: string | null, aus?: string) => {
        gedaechtnis.beobachte(g, mm, ordner, jetzt, { aus }); n++;
        // am Handy: auch für den PC vormerken (geht mit dem nächsten Abgleich hinüber)
        if (this.ohneGmailRegeln) this.db.set('gelerntNeu', [...this.db.get<any[]>('gelerntNeu', []), { m: mm, ordner, aus, zeit: jetzt }].slice(-300));
      };
      if (typeof a === 'object') {
        const l = name(a.ordner); if (!l || !this.eigenerOrdner(l)) continue;
        merke(l.name);
      } else {
        // zurück in den Posteingang: jeder eigene Ordner, in dem sie lag, war falsch
        for (const id of m.labelIds) { const l = name(id); if (l && this.eigenerOrdner(l)) merke(null, l.name); }
      }
    }
    if (!n) return;
    this.gedaechtnisSchreiben(g);
    this.log(typeof a === 'object' ? `Gemerkt: ${n} Mail${n === 1 ? '' : 's'} nach „${name(a.ordner)?.name}“ – ähnliche Mails kommen künftig auch dorthin.` : `Gemerkt: ${n} Mail${n === 1 ? '' : 's'} gehörte${n === 1 ? '' : 'n'} nicht in den Ordner.`);
  }

  /** Gelernte Aktion zurückgeholt (Verlauf → „Zurückholen“): Gegenbeispiel. */
  private lerneAusZurueck(eintrag: { absender: string; betreff: string; begruendung: string }) {
    const m = /^Gelernt:.*?nach „([^“]+)“/.exec(eintrag.begruendung); if (!m) return;
    const g = this.gedaechtnisLesen();
    gedaechtnis.beobachte(g, { absender: eintrag.absender, domain: ordnerBasis(eintrag.absender.split('@')[1] ?? '') ?? '', betreff: eintrag.betreff }, null, this.jetzt(), { aus: m[1] });
    this.gedaechtnisSchreiben(g);
    this.log(`Gemerkt: Mails wie „${eintrag.betreff.slice(0, 60)}“ gehören nicht nach „${m[1]}“.`);
  }

  /**
   * Ordner-Inhalt in Gmail lesen und daraus lernen – so zählt auch, was Tiry am Handy oder in Gmail selbst verschiebt.
   * Nur eigene Ordner (nicht die automatischen Firmen-Ordner, nicht die Aufräumer-Etiketten), nur was nicht im Posteingang liegt.
   */
  async gedaechtnisAbgleich(): Promise<number> {
    await this.vorrangAbwarten();
    const firmen = new Set(this.ordnerListe().map((o) => o.name));
    const ordner = (await this.gmail.labels()).filter((l) => this.eigenerOrdner(l) && !firmen.has(l.name)).slice(0, this.ohneGmailRegeln ? 20 : 60);
    const bestand: Array<{ m: gedaechtnis.MailMerkmale; ordner: string; zeit: number }> = [];
    for (const o of ordner) {
      await this.vorrangAbwarten();
      const r = await this.gmail.listeOrdner(o.id, '-in:inbox -in:trash -in:spam newer_than:400d', undefined, this.ohneGmailRegeln ? 25 : 40);
      if (!r.ids.length) continue;
      for (const m of await this.gmail.holeMetadaten(r.ids)) {
        const mm = Aufraeumer.merkmale(m);
        if (mm.absender && mm.absender !== this.email.toLowerCase()) bestand.push({ m: mm, ordner: o.name, zeit: Number(m.internalDate) || this.jetzt() });
      }
    }
    this.gedaechtnisSchreiben(gedaechtnis.ausBestand(this.gedaechtnisLesen(), bestand, this.jetzt()));
    this.log(`Ordner-Gedächtnis: ${bestand.length} Beispiele aus ${ordner.length} Ordnern gelernt.`);
    return bestand.length;
  }

  /** Für die Oberfläche (Regeln → „Gelernt“). */
  gedaechtnisUebersicht() { return gedaechtnis.uebersicht(this.gedaechtnisLesen(), this.jetzt()).slice(0, 300); }
  gedaechtnisVergessen(wer: string, art: 'absender' | 'firma') {
    const g = this.gedaechtnisLesen(); gedaechtnis.vergiss(g, wer, art); this.gedaechtnisSchreiben(g);
    this.log(`Vergessen: ${wer} – wird nicht mehr automatisch in einen Ordner gelegt.`);
  }

  /** Läuft gerade eine Nachprüfung über viele Mails? Dann keine Einzelmeldungen an die Oberfläche. */
  private gedaechtnisLaeuft = false;

  // ---------------- Ordner für Vielschreiber ----------------
  /** Kommt diese Mail grundsätzlich für einen Firmen-Ordner in Frage (ohne Mengen-Schwelle)? */
  ordnerKandidat(mail: Mail, s: Signale, schutz: Schutz, e: Entscheidung): { basis: string; name: string } | null {
    if (!this.db.einstellungen().ordnerAn) return null;
    if (e.kategorie === 'spam' || e.kategorie === 'phishing' || s.phishingMerkmale.length) return null;
    if (mail.labelIds.includes('STARRED') || (s.absender && this.db.istKontakt(s.absender))) return null;
    if (schutz.geschuetzt && !String(schutz.grund ?? '').startsWith('Schutzwort')) return null; // Weiße Liste, Stern, Kontakt: nie
    const basis = ordnerBasis(s.domain);
    if (!basis || this.db.get<string[]>('ordnerAus', []).includes(basis)) return null;
    return { basis, name: ordnerName(basis) };
  }

  /** Mails je Firma (Datenbank + Altbestand-Vorschau). */
  private firmenAnzahl(): Map<string, number> {
    const m = new Map<string, number>();
    for (const r of this.db.domainAnzahlen()) { const b = ordnerBasis(r.domain); if (b) m.set(b, (m.get(b) ?? 0) + r.anzahl); }
    for (const [b, n] of this.altZaehler) m.set(b, Math.max(m.get(b) ?? 0, n));
    return m;
  }

  ordnerFuer(mail: Mail, s: Signale, schutz: Schutz, e: Entscheidung, anzahl = this.firmenAnzahl()): { basis: string; name: string; anzahl: number } | null {
    const k = this.ordnerKandidat(mail, s, schutz, e);
    if (!k) return null;
    const n = anzahl.get(k.basis) ?? 0;
    return n >= this.db.einstellungen().ordnerAb ? { ...k, anzahl: n } : null;
  }

  /** Plan „in den Ordner verschieben“: Ordner-Etikett statt Sorten-Etikett, raus aus dem Posteingang. */
  private mitOrdner(plan: Plan | null, mail: Mail, name: string, neueMail = false, kategorie?: Kategorie, festSchutz = false): Plan {
    const p: Plan = { aktionen: ['label'], add: [name], remove: [], papierkorb: false, abmelden: !!plan?.abmelden };
    // Neue Mails bleiben im Posteingang (Tiry will sie sehen) – sie bekommen nur das Firmen-Etikett und wandern erst
    // per „Alles einordnen“ in den Ordner. Nur Werbung/Newsletter räumt der Aufräumer wie gewohnt gleich weg.
    // Fest geschützte Mails (Kontakt, Weiße Liste), Versand/Bestellung und Zeitkritisches bleiben immer im Posteingang.
    // Nur per Schutzwort geschützte (z. B. „Rechnung“) dürfen beim Aufräumen des Altbestands in den Firmen-Ordner (Tirys Wunsch).
    const text = `${mail.headers['subject'] ?? ''} ${mail.snippet ?? ''}`;
    const bleibt = festSchutz || (neueMail && !plan) || Aufraeumer.bleibtImPosteingang(text);
    const raus = !bleibt && (!neueMail || (!!plan?.remove.includes('INBOX') && (kategorie === 'werbung' || kategorie === 'newsletter')));
    if (raus && mail.labelIds.includes('INBOX')) { p.remove.push('INBOX'); p.aktionen.push('archivieren'); }
    if (plan?.remove.includes('UNREAD')) { p.remove.push('UNREAD'); p.aktionen.push('gelesen'); }
    if (p.abmelden) p.aktionen.push('abmelden');
    return p;
  }

  /** Tirys feste Regel: Versand-Infos, Bestellungen und Zeitkritisches (Mahnung, Code, Termin …) bleiben im Posteingang. */
  static bleibtImPosteingang(text: string): boolean { return !!(versandOderBestellung(text) || zeitkritisch(text)); }

  /** Alle Firmen-Ordner mit Mengen (für die Oberfläche). */
  ordnerListe(): Array<{ basis: string; name: string; anzahl: number; aktiv: boolean; ueberSchwelle: boolean }> {
    const aus = this.db.get<string[]>('ordnerAus', []); const ab = this.db.einstellungen().ordnerAb;
    return [...this.firmenAnzahl()].filter(([, n]) => n >= Math.min(ab, 3))
      .sort((a, b) => b[1] - a[1]).slice(0, 60)
      .map(([basis, anzahl]) => ({ basis, name: ordnerName(basis), anzahl, aktiv: !aus.includes(basis), ueberSchwelle: anzahl >= ab }));
  }
  /** Tiry hat einen Ordner gelöscht: Ist es ein Firmen-Ordner, wird er nicht wieder angelegt und seine Gmail-Regel entfällt. */
  ordnerVergessen(name: string) {
    const o = [...this.firmenAnzahl().keys()].find((b) => ordnerName(b) === name);
    if (!o) return;
    this.ordnerSchalten(o, false);
    const bekannt = this.db.get<Record<string, string>>('autoFilter', {});
    const fid = bekannt[`ordner:${o}`];
    if (fid) { delete bekannt[`ordner:${o}`]; this.db.set('autoFilter', bekannt); void this.gmail.filterLoeschen(fid).catch(() => {}); }
  }

  ordnerSchalten(basis: string, aktiv: boolean) {
    const aus = new Set(this.db.get<string[]>('ordnerAus', []));
    if (aktiv) aus.delete(basis); else aus.add(basis);
    this.db.set('ordnerAus', [...aus]);
  }

  private plan(mail: Mail, s: Signale, e: Entscheidung): Plan {
    const einst = this.db.einstellungen();
    const h = s.absender ? this.db.absenderHistorie(s.absender) : null;
    // Automatisch abmelden nur, wenn Tiry die Mails dieses Absenders nie öffnet (mind. 3 Stück) oder er ihn auf die Schwarze Liste gesetzt hat.
    const schwarz = this.db.regeln().some((r) => r.art === 'schwarz' && r.aktiv && r.feld === 'adresse' && r.wert === s.absender);
    const abmeldenErlaubt = !this.db.istAbgemeldet(s.absender) && (schwarz || (!!h && h.anzahl >= 3 && h.gelesen === 0));
    // Zeitkritisches (Mahnung, Paket heute, Code, Termin …) bleibt im Posteingang – auch wenn es Update oder Beleg ist.
    // Versand-Infos und Bestellungen ebenso – auch wenn sie wie Werbung aussehen (Tirys Wunsch: er räumt sie selbst weg).
    const text = `${s.betreff} ${mail.snippet}`;
    if (e.kategorie === 'werbung' && Aufraeumer.bleibtImPosteingang(text)) {
      return { aktionen: ['label'], add: [`${LABEL_PREFIX}/Belege`], remove: [], papierkorb: false, abmelden: false };
    }
    if ((e.kategorie === 'benachrichtigung' || e.kategorie === 'newsletter') && (zeitkritisch(text) || versandOderBestellung(text))) {
      return { aktionen: ['label'], add: [`${LABEL_PREFIX}/${KATEGORIE_NAME[e.kategorie]}`], remove: [], papierkorb: false, abmelden: false };
    }
    return planeAktionen(e.kategorie, einst.aktionen[e.kategorie] ?? ['behalten'], mail, s, { abmeldenErlaubt });
  }

  private verbucheGmailFilter(mail: Mail, durchlauf: string) {
    const von = (mail.headers['from'] ?? '').toLowerCase();
    const regel = this.db.regeln().find((r) => r.gmailFilterId && von.includes(r.wert));
    if (!regel) return;
    const vorher = [...new Set([...mail.labelIds.filter((l) => l !== 'TRASH'), 'INBOX'])];
    const id = this.db.protokolliere({ zeit: this.jetzt(), durchlauf, mailId: mail.id, absender: von.match(/[^<\s]+@[^>\s]+/)?.[0] ?? von,
      betreff: mail.headers['subject'] ?? '', kategorie: regel.kategorie ?? 'werbung', sicherheit: 100, stufe: 'regeln',
      begruendung: `Gmail-Filter (läuft auf Googles Servern): ${beschreibeBedingung(regel)} → Papierkorb.`, aktionen: ['papierkorb'], trocken: false,
      vorherLabels: vorher, nachherLabels: mail.labelIds, status: 'ok', hinweis: 'Von Gmail selbst erledigt, während der PC aus war.' });
    this.emit('aktion', this.db.eintrag(id));
  }

  // ---------------- Kontakte (Sicherheitsregel 3) ----------------
  async kontakteAktualisieren(grenze = 1000) {
    const ids = await this.alleIds('in:sent', grenze);
    const adressen = new Set<string>();
    for (let i = 0; i < ids.length; i += 100) {
      for (const m of await this.gmail.holeMetadaten(ids.slice(i, i + 100))) {
        for (const k of ['to', 'cc', 'bcc']) for (const a of parseAdressListe(m.headers[k])) adressen.add(a.adresse);
      }
    }
    if (this.email) adressen.delete(this.email.toLowerCase());
    this.db.kontakteSetzen(adressen);
    this.db.set('kontakteStand', this.jetzt());
    this.log(`${adressen.size} Kontakte aus „Gesendet“ geschützt.`);
  }

  // ---------------- Zu prüfen: Entscheidungen trainieren Regeln ----------------
  /**
   * Tiry entscheidet für einen Absender: Regel lernen und ALLE offenen Mails dieses Absenders gleich mit erledigen
   * (behalten: bleiben; weg: wie Werbung/Newsletter behandeln – nie endgültig gelöscht).
   */
  /** Gmail-Filter im Hintergrund nachziehen – die Oberfläche wartet nie darauf. */
  private filterLaeuft: Promise<unknown> | null = null;
  filterVerzoegerung = 3000;
  async filterFertig(): Promise<void> { await this.filterLaeuft; }
  filterBald(): void {
    if (this.filterLaeuft) return;
    this.filterLaeuft = new Promise((r) => setTimeout(r, this.filterVerzoegerung)).then(() => this.filterExport())
      .catch((e) => this.log(`Gmail-Filter: ${(e as Error).message}`)).finally(() => { this.filterLaeuft = null; });
  }

  async entscheide(mailId: string, wahl: 'behalten' | 'weg', opt: { ohneFilter?: boolean; still?: boolean } = {}): Promise<{ regel: Regel; eintrag: number | null; anzahl: number }> {
    const alleOffen = this.db.zuPruefen();
    const offen = alleOffen.find((p) => p.mailId === mailId);
    if (!offen) throw new Error('Mail ist nicht (mehr) in „Zu prüfen“.');
    const gruppe = alleOffen.filter((p) => p.absender === offen.absender);
    const einst = this.db.einstellungen();
    const lauf = `entscheidung-${this.jetzt()}`;
    let regel: Regel; let eintrag: number | null = null;
    if (wahl === 'behalten') {
      this.db.regelEntfernen('gelernt', 'adresse', offen.absender);
      regel = this.db.regelMerken('gelernt', 'adresse', offen.absender, 'persoenlich', this.jetzt());
      eintrag = this.db.protokolliere({ zeit: this.jetzt(), durchlauf: lauf, mailId, absender: offen.absender,
        betreff: offen.betreff, kategorie: 'persoenlich', sicherheit: 100, stufe: 'regeln', begruendung: `Tiry: behalten – gelernt für ${offen.absender}${gruppe.length > 1 ? ` (${gruppe.length} Mails)` : ''}.`,
        aktionen: ['behalten'], trocken: einst.trockenlauf, vorherLabels: [], nachherLabels: [], status: 'ok', hinweis: null });
    } else {
      const ziel: Kategorie = MUELL.includes(offen.kategorie) ? offen.kategorie : 'werbung';
      regel = this.db.regelMerken('gelernt', 'adresse', offen.absender, ziel, this.jetzt());
      const ids = gruppe.map((p) => p.mailId);
      for (let i = 0; i < ids.length; i += 50) {
        for (const mail of await this.gmail.holeMetadaten(ids.slice(i, i + 50))) {
          const { signale } = await ordneEin(mail, { einstellungen: { ...einst, kiAn: false }, regeln: [], istKontakt: () => false, historie: () => null });
          const e: Entscheidung = { kategorie: ziel, sicherheit: 100, stufe: 'regeln', begruendung: `Tiry: weg damit → ${KATEGORIE_NAME[ziel]}. Regel gelernt.`, regelId: regel.id };
          const plan = planeAktionen(ziel, einst.aktionen[ziel], mail, signale, { abmeldenErlaubt: false });
          if (plan.aktionen.length === 1 && plan.aktionen[0] === 'behalten') { plan.aktionen = ['archivieren']; plan.remove = mail.labelIds.includes('INBOX') ? ['INBOX'] : []; }
          const id = await this.aus.ausfuehren(mail, signale, e, plan, { durchlauf: lauf, trocken: einst.trockenlauf });
          if (mail.id === mailId) eintrag = id;
        }
      }
    }
    for (const p of gruppe) this.db.pruefenErledigt(p.mailId, this.jetzt());
    if (eintrag && !opt.still) this.emit('aktion', this.db.eintrag(eintrag));
    if (!opt.ohneFilter) this.filterBald();
    this.emit('postfach', { neu: 0 });
    return { regel, eintrag, anzahl: gruppe.length };
  }

  /** „Alle wie vorgeschlagen“: für jeden Absender den Vorschlag übernehmen (Werbung/Newsletter/… → weg, sonst behalten). */
  async alleWieVorgeschlagen(): Promise<{ absender: number; weg: number; behalten: number; mails: number; fehler: number }> {
    const gruppen = new Map<string, ReturnType<Speicher['zuPruefen']>>();
    for (const p of this.db.zuPruefen()) { if (!gruppen.has(p.absender)) gruppen.set(p.absender, []); gruppen.get(p.absender)!.push(p); }
    let weg = 0, behalten = 0, mails = 0, fehler = 0;
    {
      for (const [, g] of gruppen) {
        const wahl = MUELL.includes(g[0].kategorie) ? 'weg' : 'behalten';
        try { const r = await this.entscheide(g[0].mailId, wahl, { ohneFilter: true, still: true }); mails += r.anzahl; if (wahl === 'weg') weg++; else behalten++; }
        catch (e) { fehler++; this.log(`Vorschlag für ${g[0].absender}: ${(e as Error).message}`); }
      }
    }
    this.filterBald();
    this.emit('postfach', { neu: 0 });
    return { absender: weg + behalten, weg, behalten, mails, fehler };
  }

  // ---------------- Absender-Aktionen ----------------
  async absenderAktion(adresse: string, aktion: 'immer_behalten' | 'immer_weg' | 'abmelden'): Promise<string> {
    adresse = adresse.toLowerCase();
    if (aktion === 'immer_behalten') {
      this.db.regelEntfernen('schwarz', 'adresse', adresse); this.db.regelEntfernen('gelernt', 'adresse', adresse);
      this.db.regelMerken('weiss', 'adresse', adresse, null, this.jetzt());
      return `${adresse} steht jetzt auf der Weißen Liste.`;
    }
    if (aktion === 'immer_weg') {
      this.db.regelEntfernen('weiss', 'adresse', adresse);
      const info = this.db.topAbsender(100000).find((a) => a.adresse === adresse);
      const kat = (info?.kategorie && MUELL.includes(info.kategorie as Kategorie) ? info.kategorie : 'werbung') as Kategorie;
      this.db.regelMerken('schwarz', 'adresse', adresse, kat, this.jetzt());
      this.filterBald(); // Gmail-Filter im Hintergrund – die Regel gilt sofort, auch wenn Google gerade bremst
      let problem = '';
      // auch die Mails dieses Absenders, die schon im Posteingang liegen, gleich wegräumen (nie endgültig: Archiv bzw. Papierkorb)
      let weg = 0;
      try {
        // nur Mails, deren Absender genau diese Adresse ist; nie mit Stern; Versand/Bestellung/Zeitkritisches bleiben (Tirys Regel).
        // Jede Mail läuft über den Ausführer → steht im Verlauf und lässt sich zurückholen.
        const kandidaten = await this.alleIds(`from:${adresse} in:inbox -is:starred`, 5000);
        const akt = this.db.einstellungen().aktionen[kat] ?? [];
        const trocken = this.db.einstellungen().trockenlauf;
        if (kandidaten.length && !trocken) {
          const durchlauf = `immerweg-${this.jetzt()}`;
          for (let i = 0; i < kandidaten.length; i += 100) {
            for (const m of await this.gmail.holeMetadaten(kandidaten.slice(i, i + 100))) {
              if (parseAdresse(m.headers['from'] ?? '').adresse.toLowerCase() !== adresse || m.labelIds.includes('STARRED')) continue;
              const sg = ermittleSignale(m, null);
              const text = `${sg.betreff} ${m.snippet}`;
              if (versandOderBestellung(text) || zeitkritisch(text)) continue;
              const plan = planeAktionen(kat, akt, m, sg, { abmeldenErlaubt: false });
              if (plan.aktionen.length === 1 && plan.aktionen[0] === 'behalten') continue;
              await this.aus.ausfuehren(m, sg, { kategorie: kat, sicherheit: 100, stufe: 'regeln', begruendung: `Von dir auf „Immer weg“ gesetzt: ${adresse}.` } as Entscheidung, plan,
                { durchlauf, trocken: false, zeit: this.jetzt() });
              weg++;
            }
          }
          if (weg) this.emit('postfach', { neu: 0 });
        }
      } catch (e) { problem = (e as Error).message; this.log(`Vorhandene Mails von ${adresse}: ${problem}`); }
      return `${adresse} steht auf „Immer weg“ – künftig ${KATEGORIE_NAME[kat]}.${weg ? ` ${weg} vorhandene ${weg === 1 ? 'Mail' : 'Mails'} gleich weggeräumt.` : ''}${problem ? ` Die schon vorhandenen Mails konnte ich gerade nicht wegräumen (${/quota|rate/i.test(problem) ? 'Google bremst' : problem}) – das holt der nächste Durchlauf nach.` : ''}`;
    }
    // abmelden
    const info = this.db.topAbsender(100000).find((a) => a.adresse === adresse);
    if (info?.kategorie === 'phishing') return 'Phishing-Verdacht – Abmelden würde die Adresse bestätigen. Nicht abgemeldet.';
    const lu = this.db.absenderListUnsub(adresse);
    if (!lu) return 'Kein List-Unsubscribe-Header bekannt – Abmelden nicht möglich.';
    if (this.db.einstellungen().trockenlauf) return `Trockenlauf: würde ${adresse} über den Abmelde-Header abmelden.`;
    const r = await abmelden(JSON.parse(lu), { gmail: this.gmail, eigeneAdresse: this.email, phishing: false, post: this.post });
    if (!r.ok) return `Nicht abgemeldet: ${r.grund}`;
    this.db.absenderAbgemeldet(adresse, this.jetzt());
    this.db.protokolliere({ zeit: this.jetzt(), durchlauf: `abmelden-${this.jetzt()}`, mailId: '-', absender: adresse, betreff: '(Abmeldung)',
      kategorie: (info?.kategorie as Kategorie) ?? 'newsletter', sicherheit: 100, stufe: 'regeln', begruendung: `Tiry: abmelden über ${r.weg}.`,
      aktionen: ['abmelden'], trocken: false, vorherLabels: [], nachherLabels: [], status: 'ok', hinweis: 'Abmeldung lässt sich nicht rückgängig machen.' });
    return `Abgemeldet per ${r.weg} (${r.ziel}).`;
  }

  // ---------------- Gmail-Filter-Export ----------------
  /** Regeln, die eindeutig genug für einen echten Gmail-Filter sind. */
  filterKandidaten(): Regel[] {
    const e = this.db.einstellungen();
    return this.db.regeln().filter((r) => r.aktiv && r.kategorie && MUELL.includes(r.kategorie) && r.feld !== 'stichwort' &&
      (r.art === 'schwarz' || (r.art === 'gelernt' && r.bestaetigt >= e.filterExportAb)));
  }

  filterAktion(kat: Kategorie): { addLabelIds: string[]; removeLabelIds: string[] } | null {
    const akt = this.db.einstellungen().aktionen[kat] ?? [];
    if (akt.includes('papierkorb')) return { addLabelIds: ['TRASH'], removeLabelIds: ['INBOX'] };
    const remove: string[] = [];
    if (akt.includes('archivieren')) remove.push('INBOX');
    if (akt.includes('gelesen')) remove.push('UNREAD');
    if (!remove.length && !akt.includes('label')) return null;
    return { addLabelIds: [], removeLabelIds: remove };
  }

  /** Legt fehlende Filter an. Erst nach Tirys Zustimmung und nie im Trockenlauf. */
  /** Handy: Gmail-Regeln trägt nur der PC ein (sonst doppelt). */
  ohneGmailRegeln = false;

  async filterExport(): Promise<{ angelegt: number; wartet: number; frage: boolean }> {
    if (this.ohneGmailRegeln) return { angelegt: 0, wartet: 0, frage: false };
    if (this.db.einstellungen().filterExportFreigegeben && !this.db.einstellungen().trockenlauf) await this.ordnerFilterUmstellen();
    const e = this.db.einstellungen();
    const offen = this.filterKandidaten().filter((r) => !r.gmailFilterId);
    const autoOffen = this.autoFilterPlan().filter((p) => !this.db.get<Record<string, string>>('autoFilter', {})[p.schluessel]).length;
    if (!offen.length && !autoOffen) return { angelegt: 0, wartet: 0, frage: false };
    if (e.trockenlauf) return { angelegt: 0, wartet: offen.length, frage: false };
    if (!e.filterExportFreigegeben) { this.emit('frage', { art: 'filter', anzahl: offen.length + autoOffen }); return { angelegt: 0, wartet: offen.length + autoOffen, frage: true }; }
    const negatedQuery = [...new Set([...e.schutzwoerter.filter(Boolean), ...VERSAND_REGEL_WOERTER])].map((w) => (/\s/.test(w) ? `"${w}"` : w)).join(' OR ');
    let angelegt = 0;
    for (const r of offen) {
      const akt = this.filterAktion(r.kategorie!);
      if (!akt) continue;
      if (this.db.einstellungen().aktionen[r.kategorie!].includes('label')) akt.addLabelIds.push(await this.aus.labelId(`${LABEL_PREFIX}/${KATEGORIE_NAME[r.kategorie!]}`));
      try {
        const id = await this.gmail.filterAnlegen({ from: r.wert, negatedQuery }, akt);
        this.db.regelFilter(r.id, id); angelegt++;
        this.log(`Gmail-Filter angelegt: ${beschreibeBedingung(r)}.`);
      } catch (err) { this.log(`Gmail-Filter für ${r.wert} fehlgeschlagen: ${(err as Error).message}`); }
    }
    const auto = await this.autoFilterExport(negatedQuery);
    return { angelegt: angelegt + auto, wartet: offen.length - angelegt, frage: false };
  }

  /**
   * Damit auch bei ausgeschaltetem PC aufgeräumt wird: Gmail-Filter, die Google selbst rund um die Uhr ausführt –
   * für Absender, die der Aufräumer schon oft als Werbung/Newsletter einsortiert hat, und für die Firmen-Ordner (Amazon, DHL …).
   * Schutzwörter (Rechnung, Bestellung …) bleiben bei Werbung/Newsletter ausgenommen; Firmen-Ordner nehmen Bestellungen mit (Tirys Wunsch).
   * Nie für Kontakte, Weiße Liste oder Privat-Adressen.
   */
  autoFilterPlan(): Array<{ schluessel: string; von: string; kategorie?: Kategorie; ordner?: string }> {
    const e = this.db.einstellungen();
    const weiss = new Set(this.db.regeln().filter((r) => r.art === 'weiss' && r.aktiv).map((r) => r.wert));
    const schonRegel = new Set(this.db.regeln().filter((r) => r.art !== 'weiss').map((r) => r.wert)); // eigene Regeln haben eigene Filter
    const ordner = this.ordnerListe().filter((o) => o.aktiv && o.ueberSchwelle && e.ordnerAn);
    const ordnerBasen = new Set(ordner.map((o) => o.basis));
    const liste: Array<{ schluessel: string; von: string; kategorie?: Kategorie; ordner?: string }> = [];
    for (const o of ordner) if (!weiss.has(o.basis)) liste.push({ schluessel: `ordner:${o.basis}`, von: o.basis, ordner: o.name });
    for (const a of this.db.vielschreiberMuell(Math.max(3, e.filterExportAb))) {
      const dom = a.adresse.split('@')[1] ?? '';
      if (weiss.has(a.adresse) || weiss.has(dom) || schonRegel.has(a.adresse) || !ordnerBasis(dom) || [...ordnerBasen].some((b) => dom === b || dom.endsWith(`.${b}`))) continue;
      liste.push({ schluessel: `absender:${a.adresse}`, von: a.adresse, kategorie: a.kategorie as Kategorie });
    }
    return liste.slice(0, 400); // Gmail erlaubt höchstens 1000 Filter
  }

  private async autoFilterExport(negatedQuery: string): Promise<number> {
    await this.ordnerFilterUmstellen();
    const bekannt = this.db.get<Record<string, string>>('autoFilter', {});
    let n = 0;
    for (const p of this.autoFilterPlan()) {
      if (bekannt[p.schluessel]) continue;
      try {
        let akt: { addLabelIds: string[]; removeLabelIds: string[] } | null;
        if (p.ordner) akt = { addLabelIds: [await this.aus.labelId(p.ordner)], removeLabelIds: [] }; // nur Etikett – bleibt im Posteingang
        else {
          akt = this.filterAktion(p.kategorie!);
          if (akt && this.db.einstellungen().aktionen[p.kategorie!].includes('label')) akt.addLabelIds.push(await this.aus.labelId(`${LABEL_PREFIX}/${KATEGORIE_NAME[p.kategorie!]}`));
        }
        if (!akt) continue;
        bekannt[p.schluessel] = await this.gmail.filterAnlegen(p.ordner ? { from: p.von } : { from: p.von, negatedQuery }, akt);
        this.db.set('autoFilter', bekannt); n++;
        this.log(`Gmail-Filter (wirkt auch ohne PC): ${p.ordner ? `Mails von ${p.von} → Ordner „${p.ordner}“` : `${p.von} → ${KATEGORIE_NAME[p.kategorie!]}`}.`);
      } catch (err) { this.log(`Gmail-Filter für ${p.von} fehlgeschlagen: ${(err as Error).message}`); }
    }
    return n;
  }

  /**
   * Einmalig: alte Firmen-Ordner-Regeln (haben neue Mails aus dem Posteingang genommen) löschen – sie werden neu als
   * „nur Etikett“ angelegt. Und ungelesene Mails der letzten Tage, die dadurch am Posteingang vorbei gingen, zurückholen.
   */
  private async ordnerFilterUmstellen() {
    // Absender-Regeln neu anlegen: ab jetzt mit Papierkorb für Werbung und ohne Versand/Bestellungen (Tirys Wunsch 29.11.2026)
    if (!this.db.get<boolean>('absenderFilterV3', false)) {
      const b = this.db.get<Record<string, string>>('autoFilter', {});
      for (const [k, id] of Object.entries(b)) if (k.startsWith('absender:')) { try { await this.gmail.filterLoeschen(id); } catch { /* schon weg */ } delete b[k]; }
      this.db.set('autoFilter', b); this.db.set('absenderFilterV3', true);
    }
    if (this.db.get<boolean>('ordnerFilterV2', false)) return;
    const bekannt = this.db.get<Record<string, string>>('autoFilter', {});
    for (const [k, id] of Object.entries(bekannt)) if (k.startsWith('ordner:')) { try { await this.gmail.filterLoeschen(id); } catch { /* schon weg */ } delete bekannt[k]; }
    this.db.set('autoFilter', bekannt);
    try {
      const ids = await this.alleIds('is:unread newer_than:4d -in:inbox -in:spam -in:trash -in:sent -in:drafts', 2000);
      const zurueck: string[] = [];
      for (let i = 0; i < ids.length; i += 100) for (const m of await this.gmail.holeMetadaten(ids.slice(i, i + 100))) {
        const kat = (this.db.db.prepare('SELECT kategorie FROM protokoll WHERE mail_id = ? ORDER BY id DESC LIMIT 1').get(m.id) as any)?.kategorie;
        if (kat === 'werbung' || kat === 'newsletter' || kat === 'spam' || kat === 'phishing' || m.labelIds.includes('CATEGORY_PROMOTIONS')) continue;
        zurueck.push(m.id);
      }
      for (let i = 0; i < zurueck.length; i += 1000) await this.gmail.batchModify(zurueck.slice(i, i + 1000), ['INBOX'], []);
      if (zurueck.length) { this.log(`${zurueck.length} neue Mails zurück in den Posteingang geholt.`); this.emit('postfach', { neu: zurueck.length }); }
    } catch (e) { this.log(`Zurückholen: ${(e as Error).message}`); }
    this.db.set('ordnerFilterV2', true);
  }

  /**
   * Einmalig nach dem Update: Mails im Posteingang, die als „Persönlich“ galten, mit der neuen Erkennung für getarnte
   * Werbung (Umfragen, Punkte-Programme, Massenversand) noch einmal prüfen. Was jetzt Werbung ist, wird wie Werbung behandelt.
   */
  /** Tiry hat Vorrang: solange er selbst einordnet, warten Hintergrund-Aufgaben (sie würden ihm Googles Kontingent wegnehmen). */
  private async vorrangAbwarten() {
    while (this.einordnen.phase === 'laeuft' || this.einordnen.phase === 'zaehlt' || this.entruempeln.phase === 'laeuft') await new Promise((r) => setTimeout(r, 2000));
  }

  async werbungNachpruefen(): Promise<number> {
    if (this.db.get<boolean>('werbungNachpruefung3', false)) return 0;
    const ids = await this.alleIds('in:inbox -is:starred', 20000);
    const katVon = (id: string) => (this.db.db.prepare('SELECT kategorie FROM protokoll WHERE mail_id = ? ORDER BY id DESC LIMIT 1').get(id) as any)?.kategorie;
    // ganzer Posteingang (ohne Stern) nach dem Primär/Belege/Updates/Werbung-Muster neu sortieren
    // fortsetzbar: schon in dieser Nachprüfung erledigte Mails überspringen (nach einem Neustart nicht von vorn – schont Googles Grenze)
    const schon = new Set((this.db.db.prepare("SELECT DISTINCT mail_id AS id FROM protokoll WHERE durchlauf = 'nachpruefung3'").all() as any[]).map((r) => r.id));
    const kandidaten = ids.filter((id) => !schon.has(id));
    let neu = 0;
    {
      for (let i = 0; i < kandidaten.length; i += 50) {
        await this.vorrangAbwarten();
        for (const m of await this.gmail.holeMetadaten(kandidaten.slice(i, i + 50))) {
          this.db.vergiss(m.id);
          await this.verarbeite(m, 'nachpruefung3', true);
          const k = katVon(m.id);
          if (k === 'werbung' || k === 'newsletter') neu++;
        }
        await new Promise((r) => setTimeout(r, 15_000)); // Schneckentempo (~35 Einheiten/s): darf Tiry nie Googles Kontingent wegnehmen
      }
    }
    this.db.set('werbungNachpruefung3', true);
    if (neu) { this.log(`Nachprüfung: ${neu} getarnte Werbe-Mails im Posteingang erkannt und weggeräumt.`); this.emit('postfach', { neu: 0 }); }
    return neu;
  }

  /** Einmalig: Mails vom eigenen Geschäft (velo-center.de) der letzten 7 Tage, die weggeräumt wurden, zurück in den Posteingang. */
  private async geschaeftZurueck() {
    if (this.db.get<boolean>('geschaeftZurueck2', false)) return;
    // auch über rapidmail verschickte Velocenter-Mails (andere Absender-Adresse, z. B. velocenter-test@rapidmail.de)
    const ids = await this.alleIds('{from:velo-center.de from:velocenter-hessert.de from:velocenter velocenter} newer_than:7d -in:inbox -in:sent -in:drafts -in:spam in:anywhere', 500);
    for (const m of await this.gmail.holeMetadaten(ids)) {
      if (m.labelIds.includes('TRASH')) await this.gmail.untrash(m.id);
      await this.gmail.modify(m.id, ['INBOX'], m.labelIds.includes('SPAM') ? ['SPAM'] : []);
    }
    if (ids.length) { this.log(`${ids.length} Mails vom Velocenter zurück in den Posteingang geholt.`); this.emit('postfach', { neu: ids.length }); }
    this.db.set('geschaeftZurueck2', true);
  }

  /** Tiry schaltet „Auch bei ausgeschaltetem PC“ aus: alle automatisch angelegten Gmail-Filter wieder löschen. */
  async autoFilterEntfernen(): Promise<number> {
    const bekannt = this.db.get<Record<string, string>>('autoFilter', {});
    let n = 0;
    for (const [k, id] of Object.entries(bekannt)) { try { await this.gmail.filterLoeschen(id); } catch { /* schon weg */ } delete bekannt[k]; n++; }
    this.db.set('autoFilter', bekannt);
    return n;
  }

  // ---------------- Posteingang entrümpeln (Tirys Wunsch nach dem Altbestand) ----------------
  // Alte ungelesene Mails als gelesen markieren (nichts verschoben/gelöscht) und alte Infos ins Archiv.
  // Mit Stern bleibt unberührt. Ein Klick macht alles wieder rückgängig.
  entruempeln: { phase: 'leer' | 'zaehlt' | 'bereit' | 'laeuft' | 'fertig'; gelesen: number; archiv: number; erledigt: number; gesamt: number; zeit?: number } = { phase: 'leer', gelesen: 0, archiv: 0, erledigt: 0, gesamt: 0 };
  private entIds: { gelesen: string[]; archiv: string[] } = { gelesen: [], archiv: [] };

  /** Bricht der Lauf ab, steht der Zustand nicht für immer auf „läuft“ (sonst hängen Knöpfe, Updates und das Handy). */
  async entruempelnVorschau(tageGelesen = 14, tageArchiv = 30) {
    try { return await this.entruempelnVorschauLauf(tageGelesen, tageArchiv); }
    catch (e) { if (!/läuft schon|Erst /.test((e as Error).message)) { this.entruempeln = { phase: 'leer', gelesen: 0, archiv: 0, erledigt: 0, gesamt: 0 }; this.emit('entruempeln', this.entruempeln); this.log(`entruempelnVorschau: abgebrochen – ${(e as Error).message}`); } throw e; }
  }
  private async entruempelnVorschauLauf(tageGelesen = 14, tageArchiv = 30) {
    this.entruempeln = { phase: 'zaehlt', gelesen: 0, archiv: 0, erledigt: 0, gesamt: 0 };
    this.emit('entruempeln', this.entruempeln);
    const gelesen = await this.alleIds(`in:inbox is:unread older_than:${tageGelesen}d -is:starred`);
    const labels = await this.gmail.labels();
    const info = labels.find((l) => l.name === `${LABEL_PREFIX}/${KATEGORIE_NAME.benachrichtigung}`);
    let archiv: string[] = [];
    if (info) {
      let token: string | undefined;
      do { const r = await this.gmail.listeOrdner(info.id, `in:inbox older_than:${tageArchiv}d -is:starred`, token, 500); archiv.push(...r.ids); token = r.nextPageToken; } while (token);
      archiv = archiv.filter((id, i, a) => a.indexOf(id) === i);
    }
    this.entIds = { gelesen, archiv };
    this.entruempeln = { phase: 'bereit', gelesen: gelesen.length, archiv: archiv.length, erledigt: 0, gesamt: gelesen.length + archiv.length };
    this.emit('entruempeln', this.entruempeln);
    return this.entruempeln;
  }

  /** Bricht der Lauf ab, steht der Zustand nicht für immer auf „läuft“ (sonst hängen Knöpfe, Updates und das Handy). */
  async entruempelnStarten() {
    try { return await this.entruempelnStartenLauf(); }
    catch (e) { if (!/läuft schon|Erst /.test((e as Error).message)) { this.entruempeln = { phase: 'leer', gelesen: 0, archiv: 0, erledigt: 0, gesamt: 0 }; this.emit('entruempeln', this.entruempeln); this.log(`entruempelnStarten: abgebrochen – ${(e as Error).message}`); } throw e; }
  }
  private async entruempelnStartenLauf() {
    if (this.entruempeln.phase !== 'bereit') throw new Error('Erst nachzählen.');
    const { gelesen, archiv } = this.entIds;
    this.entruempeln = { ...this.entruempeln, phase: 'laeuft', erledigt: 0 };
    this.emit('entruempeln', this.entruempeln);
    // für „Rückgängig“ merken
    this.db.set('entruempelnLetzter', { zeit: this.jetzt(), gelesen, archiv });
    const stapel = async (ids: string[], remove: string[]) => {
      for (let i = 0; i < ids.length; i += 1000) {
        await this.gmail.batchModify(ids.slice(i, i + 1000), [], remove);
        this.entruempeln.erledigt += Math.min(1000, ids.length - i);
        this.emit('entruempeln', { ...this.entruempeln });
      }
    };
    await stapel(gelesen, ['UNREAD']);
    await stapel(archiv, ['INBOX']);
    this.entruempeln = { ...this.entruempeln, phase: 'fertig', zeit: this.jetzt() };
    this.log(`Posteingang entrümpelt: ${gelesen.length} als gelesen markiert, ${archiv.length} alte Infos ins Archiv.`);
    this.emit('entruempeln', this.entruempeln);
    this.emit('postfach', { neu: 0 });
    return this.entruempeln;
  }

  async entruempelnRueckgaengig(): Promise<number> {
    const l = this.db.get<{ zeit: number; gelesen: string[]; archiv: string[] } | null>('entruempelnLetzter', null);
    if (!l) return 0;
    for (let i = 0; i < l.gelesen.length; i += 1000) await this.gmail.batchModify(l.gelesen.slice(i, i + 1000), ['UNREAD'], []);
    for (let i = 0; i < l.archiv.length; i += 1000) await this.gmail.batchModify(l.archiv.slice(i, i + 1000), ['INBOX'], []);
    this.db.set('entruempelnLetzter', null);
    this.entruempeln = { phase: 'leer', gelesen: 0, archiv: 0, erledigt: 0, gesamt: 0 };
    this.emit('entruempeln', this.entruempeln);
    this.emit('postfach', { neu: 0 });
    return l.gelesen.length + l.archiv.length;
  }

  // ---------------- Posteingang einordnen: Posteingang auf 0 ----------------
  // Jede Mail (auch ungelesene – sie bleibt ungelesen) kommt in ihren Ordner: Firma → Firmen-Ordner, Privat-Adresse → „Privat“, sonst → „Zum Einordnen“.
  // Nichts wird gelöscht. Mit Stern bleibt im Posteingang. Ein Klick macht alles rückgängig.
  static readonly PRIVAT = 'Privat';
  static readonly EINORDNEN = 'Zum Einordnen';
  einordnen: { phase: 'leer' | 'zaehlt' | 'bereit' | 'laeuft' | 'fertig'; gesamt: number; erledigt: number; ziele: Array<{ name: string; anzahl: number }>; zeit?: number } = { phase: 'leer', gesamt: 0, erledigt: 0, ziele: [] };
  private einIds = new Map<string, string[]>();

  private zielOrdnerFuer(m: Mail): string {
    const kat = (this.db.db.prepare('SELECT kategorie FROM protokoll WHERE mail_id = ? ORDER BY id DESC LIMIT 1').get(m.id) as any)?.kategorie;
    return this.zielAusKopf(m.headers['from'] ?? '', m.headers['authentication-results'] ?? '', kat);
  }

  /** Ziel-Ordner für viele Mails: gemerkte Absender lokal, nur unbekannte werden bei Google abgefragt. */
  private async zieleFuer(ids: string[], lebenszeichen: (n: number) => void = () => {}): Promise<Map<string, string[]>> {
    const gruppen = new Map<string, string[]>();
    const dazu = (z: string, id: string) => { if (!gruppen.has(z)) gruppen.set(z, []); gruppen.get(z)!.push(id); };
    const bekannt = this.db.koepfe(ids);
    for (const [id, k] of bekannt) dazu(this.zielAusKopf(k.von, k.auth, k.kategorie), id);
    const fehlt = ids.filter((id) => !bekannt.has(id));
    lebenszeichen(bekannt.size);
    // unbekannte in 50er-Häppchen holen: jedes Häppchen wird sofort gemerkt (scheitert eins, ist der Rest nicht verloren)
    for (let i = 0; i < fehlt.length; i += 50) {
      for (const m of await this.gmail.holeMetadaten(fehlt.slice(i, i + 50))) {
        if (!m.labelIds.includes('INBOX') || m.labelIds.includes('STARRED')) continue;
        dazu(this.zielOrdnerFuer(m), m.id);
      }
      lebenszeichen(Math.min(50, fehlt.length - i));
    }
    return gruppen;
  }

  /** Kontakt (Tiry hat ihm geschrieben) oder Weiße Liste (Adresse/Firma) – solche Mails kommen nie in den Spam. */
  private istGeschuetzt(adresse: string): boolean {
    if (!adresse) return false;
    if (this.db.istKontakt(adresse)) return true;
    const domain = adresse.split('@')[1] ?? '';
    return this.db.regeln().some((r) => r.art === 'weiss' && r.aktiv && (r.feld === 'adresse' ? r.wert === adresse
      : r.feld === 'domain' ? domain === r.wert || domain.endsWith(`.${r.wert}`) : false));
  }

  private zielAusKopf(fromHeader: string, _auth: string, kat: string | null | undefined): string {
    const von = fromHeader.toLowerCase();
    const adresse = /[^<\s"]+@[^>\s"]+/.exec(von)?.[0] ?? '';
    // Spam/Betrug (laut Einordnung) bekommt keinen eigenen Ordner, sondern landet im Spam – nie bei Kontakten oder Weißer Liste.
    // Eine fehlgeschlagene Signaturprüfung allein reicht NICHT (passiert oft bei Newsletter-Diensten wie rapidmail; Gmail löscht Spam nach 30 Tagen).
    if ((kat === 'spam' || kat === 'phishing') && !this.istGeschuetzt(adresse)) return 'SPAM';
    const domain = adresse.split('@')[1] ?? '';
    const basis = ordnerBasis(domain);
    if (basis && !this.db.get<string[]>('ordnerAus', []).includes(basis)) return ordnerName(basis);
    if (domain) return Aufraeumer.PRIVAT;
    return Aufraeumer.EINORDNEN;
  }

  /** Bricht der Lauf ab, steht der Zustand nicht für immer auf „läuft“ (sonst hängen Knöpfe, Updates und das Handy). */
  async einordnenVorschau(q = 'in:inbox -is:starred') {
    try { return await this.einordnenVorschauLauf(q); }
    catch (e) { if (!/läuft schon|Erst /.test((e as Error).message)) { this.einordnen = { phase: 'leer', gesamt: 0, erledigt: 0, ziele: [] }; this.emit('einordnen', this.einordnen); this.log(`einordnenVorschau: abgebrochen – ${(e as Error).message}`); } throw e; }
  }
  private async einordnenVorschauLauf(q = 'in:inbox -is:starred') {
    this.einordnen = { phase: 'zaehlt', gesamt: 0, erledigt: 0, ziele: [] };
    this.emit('einordnen', this.einordnen);
    const ids = await this.alleIds(q);
    this.einordnen.gesamt = ids.length; this.emit('einordnen', { ...this.einordnen });
    const gruppen = new Map<string, string[]>();
    for (let i = 0; i < ids.length; i += 500) {
      for (const [z, l] of await this.zieleFuer(ids.slice(i, i + 500))) { if (!gruppen.has(z)) gruppen.set(z, []); gruppen.get(z)!.push(...l); }
      this.einordnen.erledigt = Math.min(ids.length, i + 500); this.emit('einordnen', { ...this.einordnen });
    }
    this.einIds = gruppen;
    this.einordnen = { phase: 'bereit', gesamt: ids.length, erledigt: 0, ziele: [...gruppen].map(([name, l]) => ({ name: name === 'SPAM' ? 'Spam' : name, anzahl: l.length })).sort((a, b) => b.anzahl - a.anzahl) };
    this.emit('einordnen', this.einordnen);
    return this.einordnen;
  }

  /** Bricht der Lauf ab, steht der Zustand nicht für immer auf „läuft“ (sonst hängen Knöpfe, Updates und das Handy). */
  async einordnenStarten(still = false) {
    try { return await this.einordnenStartenLauf(still); }
    catch (e) { if (!/läuft schon|Erst /.test((e as Error).message)) { this.einordnen = { phase: 'leer', gesamt: 0, erledigt: 0, ziele: [] }; this.emit('einordnen', this.einordnen); this.log(`einordnenStarten: abgebrochen – ${(e as Error).message}`); } throw e; }
  }
  private async einordnenStartenLauf(still = false) {
    if (this.einordnen.phase !== 'bereit') throw new Error('Erst nachzählen.');
    this.einordnen = { ...this.einordnen, phase: 'laeuft', erledigt: 0 };
    if (!still) this.emit('einordnen', this.einordnen);
    const rueck: Record<string, string[]> = this.db.get('einordnenLetzter', null) && still ? (this.db.get<any>('einordnenLetzter', null).ordner ?? {}) : {};
    for (const [name, ids] of this.einIds) {
      const label = name === 'SPAM' ? 'SPAM' : await this.aus.labelId(name);
      for (let i = 0; i < ids.length; i += 1000) {
        await this.gmail.batchModify(ids.slice(i, i + 1000), [label], ['INBOX']);
        this.einordnen.erledigt += Math.min(1000, ids.length - i);
        if (!still) this.emit('einordnen', { ...this.einordnen });
      }
      rueck[name] = [...(rueck[name] ?? []), ...ids];
      this.db.set('einordnenLetzter', { zeit: this.jetzt(), ordner: rueck }); // nach jedem Ordner sichern – bricht es ab, bleibt Rückgängig möglich
    }
    this.einordnen = { ...this.einordnen, phase: 'fertig', zeit: this.jetzt() };
    this.log(`Posteingang eingeordnet: ${this.einordnen.gesamt} Mails in ${this.einIds.size} Ordner.`);
    if (!still) { this.emit('einordnen', this.einordnen); this.emit('postfach', { neu: 0 }); }
    return this.einordnen;
  }

  /**
   * Posteingang auf 0 in einem Rutsch: in Häppchen von 500 Mails lesen → Ordner bestimmen → sofort verschieben.
   * Jedes Häppchen wird gleich für „Rückgängig“ gemerkt – bricht etwas ab, ist das Erledigte trotzdem sicher.
   * Danach wird nachgesehen, ob noch etwas im Posteingang liegt (z. B. neu angekommen), bis er leer ist.
   */
  /** Bricht der Lauf ab, steht der Zustand nicht für immer auf „läuft“ (sonst hängen Knöpfe, Updates und das Handy). */
  async allesEinordnen(): Promise<{ gesamt: number; ordner: number; fehler: number; grund?: string }> {
    try { return await this.allesEinordnenLauf(); }
    catch (e) { if (!/läuft schon|Erst /.test((e as Error).message)) { this.einordnen = { phase: 'leer', gesamt: 0, erledigt: 0, ziele: [] }; this.emit('einordnen', this.einordnen); this.log(`allesEinordnen: abgebrochen – ${(e as Error).message}`); } throw e; }
  }
  private async allesEinordnenLauf(): Promise<{ gesamt: number; ordner: number; fehler: number; grund?: string }> {
    if (this.einordnen.phase === 'laeuft' || this.einordnen.phase === 'zaehlt') throw new Error('Das Einordnen läuft schon.');
    const Q = 'in:inbox -is:starred';
    const rueck: Record<string, string[]> = {};
    const lauf = ++this.einordnenLauf; // neuer Lauf oder Rückgängig bricht eine anstehende Nachlese ab
    // sofort „läuft“ zeigen – schon beim Lesen der Liste zählt die Zahl der gefundenen Mails mit
    this.einordnen = { phase: 'laeuft', gesamt: 0, erledigt: 0, ziele: [] }; this.emit('einordnen', { ...this.einordnen });
    let ids = await this.alleIds(Q, 100_000, (n) => { this.einordnen = { phase: 'laeuft', gesamt: n, erledigt: 0, ziele: [] }; this.emit('einordnen', { ...this.einordnen }); });
    let gesamt = ids.length, erledigt = 0, fehler = 0, gelesen = 0, grund: string | undefined;
    this.einordnen = { phase: 'laeuft', gesamt, erledigt: 0, ziele: [] };
    this.emit('einordnen', { ...this.einordnen });
    const merke = () => this.db.set('einordnenLetzter', { zeit: this.jetzt(), ordner: rueck });
    // ein Durchgang mit sichtbarem Fortschritt – danach sofort „fertig“ (nicht auf die Nachkontrolle warten)
    for (let i = 0; i < ids.length; i += 500) {
      const teil = ids.slice(i, i + 500);
      const r = await this.einordnenHaeppchen(teil, rueck, (n) => {
        erledigt += n; this.einordnen = { phase: 'laeuft', gesamt, erledigt, ziele: [], gelesen } as any; this.emit('einordnen', { ...this.einordnen });
      }, (n) => { gelesen += n; this.einordnen = { phase: 'laeuft', gesamt, erledigt, ziele: [], gelesen } as any; this.emit('einordnen', { ...this.einordnen }); });
      fehler += r.fehler; if (r.grund) grund = r.grund; merke(); // Fehlgeschlagenes zählt NICHT als erledigt
      this.einordnen = { phase: 'laeuft', gesamt, erledigt, ziele: [] }; this.emit('einordnen', { ...this.einordnen });
    }
    const verschoben = Object.values(rueck).reduce((s, l) => s + l.length, 0);
    this.einordnen = { ...this.einordnen, phase: 'fertig', gesamt: verschoben, erledigt: verschoben, zeit: this.jetzt() };
    this.log(`Posteingang eingeordnet: ${verschoben} Mails in ${Object.keys(rueck).length} Ordner${fehler ? `, ${fehler} übersprungen` : ''}.`);
    this.emit('einordnen', this.einordnen); this.emit('postfach', { neu: 0 });
    // Nachkontrolle still im Hintergrund: was inzwischen neu im Posteingang liegt, auch noch einordnen
    void this.einordnenNachlese(Q, rueck, merke, lauf).catch((e) => this.log(`Einordnen (Nachlese): ${(e as Error).message}`));
    return { gesamt: verschoben, ordner: Object.keys(rueck).length, fehler, grund };
  }

  /** Zählt Einordnen-Läufe; eine Nachlese arbeitet nur, solange ihr Lauf der neueste ist (nicht nach Rückgängig). */
  private einordnenLauf = 0;
  private async einordnenNachlese(q: string, rueck: Record<string, string[]>, merke: () => void, lauf = this.einordnenLauf) {
    await new Promise((r) => setTimeout(r, 8000));
    if (lauf !== this.einordnenLauf) return;
    const ids = await this.alleIds(q); if (!ids.length) return;
    for (let i = 0; i < ids.length; i += 500) { if (lauf !== this.einordnenLauf) return; await this.einordnenHaeppchen(ids.slice(i, i + 500), rueck, () => {}); merke(); }
    this.emit('postfach', { neu: 0 });
  }

  /** 500 Mails: Ziel-Ordner bestimmen und je Ordner mit einem Sammel-Aufruf verschieben. Bis zu 3 Versuche. */
  private async einordnenHaeppchen(teil: string[], rueck: Record<string, string[]>, fortschritt: (n: number) => void, gelesen?: (n: number) => void): Promise<{ fehler: number; uebrig: number; grund?: string }> {
    const fertig = new Set<string>(); let gezaehlt = 0;
    for (let versuch = 0; ; versuch++) {
      try {
        const gruppen = await this.zieleFuer(teil, (n) => gelesen?.(n));
        // Ordner NACHEINANDER verschieben – gleichzeitig wären es bei 100 Ordnern 100 Anfragen auf einmal (Google lehnt ab)
        for (const [name, g] of gruppen) {
          if (fertig.has(name)) continue; // beim neuen Versuch schon verschobene Ordner überspringen
          const label = name === 'SPAM' ? 'SPAM' : await this.aus.labelId(name);
          // bis 9 Mails einzeln (je 5 Einheiten), ab 10 als Sammelauftrag (50 Einheiten) – das Günstigere
          if (g.length < 10) { for (const id of g) await this.gmail.modify(id, [label], ['INBOX']); }
          else await this.gmail.batchModify(g, [label], ['INBOX']);
          fertig.add(name);
          rueck[name] = [...(rueck[name] ?? []), ...g];
          gezaehlt += g.length; fortschritt(g.length); // nach jedem Ordner melden – die Zahl läuft sichtbar mit
        }
        return { fehler: 0, uebrig: Math.max(0, teil.length - gezaehlt) };
      } catch (e) {
        if (versuch >= 2) { this.log(`Einordnen: ${teil.length - gezaehlt} Mails übersprungen – ${(e as Error).message}`); return { fehler: teil.length - gezaehlt, uebrig: teil.length - gezaehlt, grund: (e as Error).message }; }
        await new Promise((r) => setTimeout(r, 5000 * (versuch + 1)));
      }
    }
  }

  async einordnenRueckgaengig(): Promise<number> {
    this.einordnenLauf++; // anstehende Nachlese darf danach nichts mehr verschieben
    const l = this.db.get<{ zeit: number; ordner: Record<string, string[]> } | null>('einordnenLetzter', null);
    if (!l) return 0;
    let n = 0;
    for (const [name, ids] of Object.entries(l.ordner)) {
      const label = name === 'SPAM' ? 'SPAM' : await this.aus.labelId(name);
      for (let i = 0; i < ids.length; i += 1000) await this.gmail.batchModify(ids.slice(i, i + 1000), ['INBOX'], [label]);
      n += ids.length;
    }
    this.db.set('einordnenLetzter', null);
    this.einordnen = { phase: 'leer', gesamt: 0, erledigt: 0, ziele: [] };
    this.emit('einordnen', this.einordnen); this.emit('postfach', { neu: 0 });
    return n;
  }

  /** Laufend (wenn eingeschaltet): gelesene Mails, die schon einen Tag im Posteingang liegen, still einordnen. */
  private async gelesenNachEinordnen() {
    const alt = this.einordnen;
    try {
      await this.einordnenVorschau('in:inbox -is:unread -is:starred older_than:1d');
      if (this.einordnen.gesamt) await this.einordnenStarten(true);
    } finally { this.einordnen = alt; }
  }

  /** Übersicht fürs Handy (siehe stand.ts). */
  baueStand(): Stand {
    const tag = new Date(this.jetzt()); tag.setHours(0, 0, 0, 0);
    const heute: Stand['heute'] = {};
    for (const f of ['wichtig', 'persoenlich', 'benachrichtigung', 'newsletter', 'werbung', 'muell']) heute[f] = { echt: 0, probe: 0 };
    // nur heutige Einträge zählen (per SQL) und die letzten 25 holen – nicht mehr 3000 Einträge je Ablage lesen
    const zeilen = this.db.db.prepare(`SELECT kategorie k, trocken t, (aktionen LIKE '%papierkorb%' OR aktionen LIKE '%archivieren%') w, COUNT(*) n
      FROM protokoll WHERE zeit >= ? AND mail_id <> '-' GROUP BY k, t, w`).all(tag.getTime()) as Array<{ k: Kategorie; t: number; w: number; n: number }>;
    for (const z of zeilen) heute[fachVon(z.k)][z.t && z.w ? 'probe' : 'echt'] += z.n;
    const alle = this.db.protokoll({ limit: 40 });
    const a = this.altbestand;
    const ei = this.einordnen, en = this.entruempeln;
    return {
      von: this.ohneGmailRegeln ? 'handy' : 'pc',
      einordnen: ei.phase !== 'leer' ? { ...ei, ziele: ei.ziele.slice(0, 40) } : null,
      entruempeln: en.phase !== 'leer' ? { ...en } : null,
      v: 1, zeit: this.jetzt(), status: this.statusInfo().status, heute, statistik: this.db.statistik(this.jetzt()),
      letzte: alle.filter((e) => e.mailId !== '-').slice(0, 25).map((e) => ({ zeit: e.zeit, absender: e.absender, betreff: e.betreff.slice(0, 120), kategorie: e.kategorie, trocken: e.trocken, ...zielVon(e) })),
      altbestand: a && a.phase !== 'leer' ? { phase: a.phase, gesamt: a.gesamt, erledigt: a.erledigt, geschafft: a.geschafft } : null,
      ordner: this.ordnerListe().filter((o) => o.aktiv && o.ueberSchwelle).slice(0, 20).map((o) => ({ name: o.name, anzahl: o.anzahl })),
      gmailRegeln: this.autoFilterAnzahl(),
    };
  }

  async standSchreiben(): Promise<void> {
    if (!this.gmail.standSpeichern) return;
    const handy = this.ohneGmailRegeln, schluessel = handy ? 'handyStandEntwurf' : 'standEntwurf';
    const id = await this.gmail.standSpeichern(standNachricht(this.baueStand(), this.email || 'ich', handy ? HANDY_STAND_BETREFF : STAND_BETREFF), this.db.get<string | null>(schluessel, null));
    this.db.set(schluessel, id);
  }

  // ---------------- Live-Abgleich PC ⇄ Handy ----------------
  // Jede Änderung wird nach höchstens 1,5 s als Stand in Gmail abgelegt; das andere Gerät liest ihn alle 2 s.
  // So sehen PC und Handy dasselbe – auch den Fortschritt von „Alles einordnen“, Entrümpeln und Altbestand.
  /** Letzter Stand des anderen Geräts (am PC: das Handy, am Handy: der PC). */
  fern: Stand | null = null;
  private standTimer: ReturnType<typeof setTimeout> | null = null;
  private warArbeit = false;
  /** Arbeitet dieses Gerät gerade an etwas Großem? */
  arbeitetSelbst(): boolean { return aktiv(this.altbestand?.phase) || aktiv(this.einordnen.phase) || aktiv(this.entruempeln.phase); }
  /** Stand gebündelt (≤ 1,5 s) ablegen. Das Handy nur, solange es selbst arbeitet (und einmal danach). */
  standBald(): void {
    const a = this.arbeitetSelbst();
    if (this.ohneGmailRegeln && !a && !this.warArbeit) return;
    this.warArbeit = a;
    if (this.standTimer) return;
    this.standTimer = setTimeout(() => {
      this.standTimer = null;
      if (this.standSchreibt) return; // vorige Ablage läuft noch – nicht aufstauen
      this.standSchreibt = true;
      void this.standSchreiben().catch((e) => this.log(`Stand: ${(e as Error).message}`)).finally(() => { this.standSchreibt = false; });
    }, a ? 4000 : 10_000);
  }
  private standSchreibt = false;
  private fernLaeuft = false;
  /** Stand des anderen Geräts lesen; bei Änderung die Anzeige sofort nachziehen. */
  async fernLesen(): Promise<void> {
    if (!this.gmail.standText || this.fernLaeuft) return; // vorige Abfrage läuft noch – nicht aufstauen
    this.fernLaeuft = true;
    let t: string | null;
    try { t = await this.gmail.standText(this.ohneGmailRegeln ? STAND_BETREFF : HANDY_STAND_BETREFF); } finally { this.fernLaeuft = false; }
    const s = t ? standLesen(t) : null;
    if (!s || s.zeit === this.fern?.zeit) return;
    const alt = this.fern; this.fern = s;
    for (const k of ['einordnen', 'entruempeln', 'altbestand'] as const) if (JSON.stringify(alt?.[k] ?? null) !== JSON.stringify(s[k] ?? null)) this.emit(k, this.zurAnzeige(k));
    this.emit('fern', s);
  }
  /** Was die Oberfläche zeigt: die eigene Arbeit – oder, wenn hier nichts läuft, die des anderen Geräts (mit Herkunft). */
  zurAnzeige(k: 'einordnen' | 'entruempeln' | 'altbestand'): any {
    const eigen: any = this[k];
    if (eigen && aktiv(eigen.phase)) return eigen;
    const f = this.fern, fe: any = f?.[k];
    if (!f || !fe || this.jetzt() - f.zeit > 90_000) return eigen;
    if (aktiv(fe.phase) || (fe.phase === 'fertig' && (!eigen || eigen.phase === 'leer' || (eigen.zeit ?? 0) < (fe.zeit ?? 0)))) return { ...fe, fern: f.von ?? (this.ohneGmailRegeln ? 'pc' : 'handy') };
    return eigen;
  }

  /** PC-Seite des Abgleichs: Handy-Änderungen einfügen, dann (wenn sich etwas geändert hat) eigene Daten fürs Handy ablegen. */
  async abgleichPc() {
    if (!this.gmail.standSpeichern || !this.gmail.entwurfDatei) return;
    const h = await this.gmail.entwurfDatei(HANDY_DATEN);
    if (h) {
      const vorher = { stand: this.db.get<number>('handyStand', 0), intervall: this.db.einstellungen().intervallSek };
      const n = handyImport(this.db, JSON.parse(h) as HandyDaten);
      if (n) this.log(`${n} Einträge vom Handy übernommen.`);
      // am Handy ausgeschaltete/gelöschte Regeln: zugehörige Gmail-Filter entfernen
      const weg = this.db.get<string[]>('filterZuLoeschen', []);
      if (weg.length) {
        const rest: string[] = [];
        for (const fid of weg) { try { await this.gmail.filterLoeschen(fid); } catch (e) { if (!/not ?found|404|nicht gefunden/i.test((e as Error).message)) rest.push(fid); } }
        this.db.set('filterZuLoeschen', rest);
      }
      if (this.db.einstellungen().intervallSek !== vorher.intervall) this.neuPlanen(); // am Handy geänderter Abstand gilt sofort
      if (n || this.db.get<number>('handyStand', 0) !== vorher.stand) this.emit('aktion', null); // auch Regel-/Einstellungs-Änderungen zeigen
    }
    const fp = pcFingerabdruck(this.db);
    if (fp === this.db.get<string>('pcDatenFp', '') && this.jetzt() - this.db.get<number>('pcDatenZeit', 0) < 60 * 60_000) return;
    if (this.jetzt() - this.db.get<number>('pcDatenZeit', 0) < 5 * 60_000 && this.db.get<number>('pcDatenZeit', 0)) return;
    const id = await this.gmail.standSpeichern(datenNachricht(PC_DATEN, this.email || 'ich', JSON.stringify(pcExport(this.db, this.jetzt()))), this.db.get<string | null>('pcDatenEntwurf', null));
    this.db.set('pcDatenEntwurf', id); this.db.set('pcDatenFp', fp); this.db.set('pcDatenZeit', this.jetzt());
  }

  /** Wie viele Filter räumen schon ohne PC auf? */
  autoFilterAnzahl(): number { return Object.keys(this.db.get<Record<string, string>>('autoFilter', {})).length + this.db.regeln().filter((r) => r.gmailFilterId).length; }

  async regelSchalten(id: number, aktiv: boolean) {
    const r = this.db.regel(id);
    if (!r) return;
    this.db.regelSchalten(id, aktiv);
    if (!aktiv && r.gmailFilterId) { try { await this.gmail.filterLoeschen(r.gmailFilterId); } catch { /* schon weg */ } this.db.regelFilter(id, null); }
    if (aktiv) await this.filterExport();
  }

  /**
   * Leere Ordner automatisch löschen. Nie: System-Ordner, Ordner mit Unterordnern, Ordner, die ein Gmail-Filter befüllt
   * (sonst liefe der Filter ins Leere), und nichts im Trockenlauf. Mails werden dabei nie angefasst – der Ordner ist ja leer.
   */
  async leereOrdnerLoeschen(): Promise<string[]> {
    if (!this.gmail.labelLoeschen || this.db.einstellungen().trockenlauf) return [];
    await this.vorrangAbwarten();
    // eigene Etiketten des Aufräumers (Aufräumer/…) nie löschen – sie werden gleich wieder gebraucht
    const labels = (await this.gmail.labels()).filter((l) => l.id.startsWith('Label_') && l.name !== LABEL_PREFIX && !l.name.startsWith(`${LABEL_PREFIX}/`));
    const vonFilter = new Set<string>();
    try { for (const f of await this.gmail.filterListe()) for (const id of f.action.addLabelIds ?? []) vonFilter.add(id); } catch { return []; }
    const weg: string[] = [];
    for (const l of labels) {
      if (vonFilter.has(l.id) || labels.some((x) => x.name.startsWith(`${l.name}/`))) continue;
      try {
        if ((await this.gmail.labelInfo(l.id)).gesamt > 0) continue;
        if ((await this.gmail.listeOrdner(l.id, '', undefined, 1)).ids.length) continue; // doppelt prüfen
        await this.gmail.labelLoeschen(l.id); weg.push(l.name);
      } catch (e) { this.log(`Ordner „${l.name}“: ${(e as Error).message}`); }
    }
    if (weg.length) { this.aus.labelCacheLeeren(); this.labelZeit = 0; this.log(`Leere Ordner gelöscht: ${weg.join(', ')}.`); this.emit('postfach', { neu: 0 }); }
    return weg;
  }

  /** Einmalig: Kleinanzeigen-Anfragen, die als „Betrug“ weggeräumt wurden, zurück in den Posteingang – samt Regeln und Filtern. */
  async kleinanzeigenZurueck(): Promise<number> {
    if (this.db.get<boolean>('kleinanzeigenZurueck1', false)) return 0;
    const ka = /@(mail\.)?(ebay-)?kleinanzeigen\.de$/;
    for (const r of this.db.regeln()) if (r.art !== 'weiss' && r.feld === 'adresse' && ka.test(r.wert) && r.kategorie !== 'persoenlich') await this.regelLoeschen(r.id);
    let n = 0;
    for (const e of this.db.protokoll({ limit: 100000, nurAktionen: true })) {
      if (!ka.test(e.absender) || !['phishing', 'spam', 'werbung'].includes(e.kategorie) || e.status !== 'ok' || e.trocken) continue;
      try { if ((await this.aus.rueckgaengig(e.id, this.jetzt())).ok) n++; } catch { /* schon zurück */ }
    }
    this.db.set('kleinanzeigenZurueck1', true);
    if (n) { this.log(`${n} Kleinanzeigen-Anfragen zurück in den Posteingang geholt.`); this.emit('postfach', { neu: 0 }); }
    return n;
  }

  async regelLoeschen(id: number) {
    const r = this.db.regel(id);
    if (r?.gmailFilterId) { try { await this.gmail.filterLoeschen(r.gmailFilterId); } catch { /* schon weg */ } }
    this.db.regelLoeschen(id);
  }

  // ---------------- Altbestand ----------------
  /** Ganzes Postfach: alle Ordner außer Gesendet/Entwürfe (Spam und Papierkorb schließt Gmail ohnehin aus). */
  static readonly ALT_SUCHE = '-in:sent -in:drafts -in:chats';

  /** Was mit einer alten Mail passiert. Platz schaffen: Werbung/Newsletter in den Papierkorb statt ins Archiv. */
  private async altEntscheiden(m: Mail, e: ReturnType<Speicher['einstellungen']>, anzahl: Map<string, number>) {
    const r = await ordneEin(m, { einstellungen: { ...e, kiAn: false }, regeln: this.db.regeln(), istKontakt: (a) => this.db.istKontakt(a), historie: (a) => this.db.absenderHistorie(a) });
    const kandidat = this.ordnerKandidat(m, r.signale, r.schutz, r.entscheidung);
    const ordner = kandidat && (anzahl.get(kandidat.basis) ?? 0) >= e.ordnerAb ? kandidat : null;
    if (ordner) {
      const grundPlan = r.schutz.geschuetzt ? null : this.plan(m, r.signale, r.entscheidung);
      const bleibt = Aufraeumer.bleibtImPosteingang(`${r.signale.betreff} ${m.snippet}`);
      const trash = !!grundPlan && !bleibt && (grundPlan.papierkorb || (e.altPlatzSchaffen && (r.entscheidung.kategorie === 'werbung' || r.entscheidung.kategorie === 'newsletter')));
      if (!trash) {
        const festSchutz = r.schutz.geschuetzt && !/^Schutzwort/.test(r.schutz.grund ?? '');
        const plan = this.mitOrdner(grundPlan, m, ordner.name, false, r.entscheidung.kategorie, festSchutz); plan.abmelden = false; plan.aktionen = plan.aktionen.filter((x) => x !== 'abmelden');
        return { r, plan, ziel: 'ordner' as const, kandidat, ordnerName: ordner.name };
      }
    }
    if (r.schutz.geschuetzt) return { r, plan: null as Plan | null, ziel: 'bleibt' as const, kandidat };
    const k = r.entscheidung.kategorie;
    let plan = this.plan(m, r.signale, r.entscheidung);
    if (e.altPlatzSchaffen && (k === 'werbung' || k === 'newsletter') && !Aufraeumer.bleibtImPosteingang(`${r.signale.betreff} ${m.snippet}`)) {
      plan = planeAktionen(k, ['papierkorb'], m, r.signale, { abmeldenErlaubt: false });
    }
    // Altbestand: nie massenhaft rückwirkend abmelden
    plan.abmelden = false; plan.aktionen = plan.aktionen.filter((a) => a !== 'abmelden');
    if (!plan.aktionen.length) plan.aktionen = ['behalten'];
    const nurBehalten = plan.aktionen.length === 1 && plan.aktionen[0] === 'behalten';
    if (nurBehalten) return { r, plan: null, ziel: 'bleibt' as const, kandidat };
    if (r.entscheidung.sicherheit < e.schwelle) return { r, plan, ziel: 'pruefen' as const, kandidat };
    return { r, plan, ziel: plan.papierkorb ? 'papierkorb' as const : plan.remove.includes('INBOX') ? 'archiv' as const : 'bleibt' as const, kandidat };
  }

  /** Bricht der Lauf ab, steht der Zustand nicht für immer auf „läuft“ (sonst hängen Knöpfe, Updates und das Handy). */
  async altbestandVorschau(grenze = 200_000) {
    try { return await this.altbestandVorschauLauf(grenze); }
    catch (e) { if (!/läuft schon|Erst /.test((e as Error).message)) { this.altbestand = { phase: 'leer', gesamt: 0, erledigt: 0, zaehler: {}, durchlauf: null, beispiele: [], ziele: { papierkorb: 0, archiv: 0, bleibt: 0, pruefen: 0, ordner: 0 }, freiBytes: 0, ordner: [] }; this.emit('altbestand', this.altbestand); this.log(`altbestandVorschau: abgebrochen – ${(e as Error).message}`); } throw e; }
  }
  private async altbestandVorschauLauf(grenze = 200_000) {
    this.altbestand = { phase: 'vorschau', gesamt: 0, erledigt: 0, zaehler: {}, durchlauf: null, beispiele: [], ziele: { papierkorb: 0, archiv: 0, bleibt: 0, pruefen: 0, ordner: 0 }, freiBytes: 0, ordner: [] };
    this.emit('altbestand', this.altbestand);
    this.altIds = (await this.alleIds(Aufraeumer.ALT_SUCHE, grenze)).filter((id) => !this.db.istVerarbeitet(id));
    this.altbestand.gesamt = this.altIds.length;
    this.emit('altbestand', this.altbestand);
    const e = this.db.einstellungen();
    const leer = new Map<string, number>();
    // Durchgang 1 (eine Abfrage je Mail): einordnen ohne Ordner und Firmen zählen
    const notiz: Array<{ ziel: 'papierkorb' | 'archiv' | 'bleibt' | 'pruefen'; basis: string | null; groesse: number; kat: Kategorie; ab: string; betreff: string }> = [];
    const firmen = new Map<string, number>();
    for (let i = 0; i < this.altIds.length; i += 100) {
      const mails = await this.gmail.holeMetadaten(this.altIds.slice(i, i + 100));
      for (const m of mails) {
        const x = await this.altEntscheiden(m, e, leer);
        const basis = ordnerBasis(x.r.signale.domain);
        if (basis) firmen.set(basis, (firmen.get(basis) ?? 0) + 1);
        notiz.push({ ziel: x.ziel as any, basis: x.kandidat?.basis ?? null, groesse: m.sizeEstimate ?? 0, kat: x.r.entscheidung.kategorie, ab: x.r.signale.absender, betreff: x.r.signale.betreff });
      }
      this.altbestand.erledigt = Math.min(this.altIds.length, i + 100);
      this.emit('altbestand', { ...this.altbestand });
    }
    // Firmen-Zählung merken (zusammen mit der Datenbank)
    this.altZaehler = firmen;
    const anzahl = this.firmenAnzahl();
    const ordner = new Map<string, number>();
    for (const n of notiz) {
      this.altbestand.zaehler[n.kat] = (this.altbestand.zaehler[n.kat] ?? 0) + 1;
      const inOrdner = e.ordnerAn && n.basis && (anzahl.get(n.basis) ?? 0) >= e.ordnerAb && n.ziel !== 'papierkorb';
      if (inOrdner) { this.altbestand.ziele.ordner++; ordner.set(n.basis!, (ordner.get(n.basis!) ?? 0) + 1); continue; }
      this.altbestand.ziele[n.ziel]++;
      if (n.ziel === 'papierkorb') {
        this.altbestand.freiBytes += n.groesse;
        if (this.altbestand.beispiele.length < 12) this.altbestand.beispiele.push({ absender: n.ab, betreff: n.betreff, kategorie: n.kat });
      }
    }
    this.altbestand.ordner = [...ordner].sort((a, b) => b[1] - a[1]).map(([basis, n]) => ({ name: ordnerName(basis), anzahl: n }));
    this.altbestand.phase = 'bereit'; this.altbestand.erledigt = 0;
    this.emit('altbestand', this.altbestand);
    return this.altbestand;
  }

  /** Bricht der Lauf ab, steht der Zustand nicht für immer auf „läuft“ (sonst hängen Knöpfe, Updates und das Handy). */
  async altbestandStarten() {
    try { return await this.altbestandStartenLauf(); }
    catch (e) { if (!/läuft schon|Erst /.test((e as Error).message)) { this.altbestand = { phase: 'leer', gesamt: 0, erledigt: 0, zaehler: {}, durchlauf: null, beispiele: [], ziele: { papierkorb: 0, archiv: 0, bleibt: 0, pruefen: 0, ordner: 0 }, freiBytes: 0, ordner: [] }; this.emit('altbestand', this.altbestand); this.log(`altbestandStarten: abgebrochen – ${(e as Error).message}`); } throw e; }
  }
  private async altbestandStartenLauf() {
    if (this.altbestand.phase !== 'bereit') throw new Error('Erst die Vorschau erstellen.');
    const durchlauf = `altbestand-${new Date(this.jetzt()).toISOString()}`;
    this.altbestand = { ...this.altbestand, phase: 'laeuft', erledigt: 0, durchlauf, geschafft: { papierkorb: 0, archiv: 0, ordner: 0, freiBytes: 0 } };
    this.emit('altbestand', this.altbestand);
    const e = this.db.einstellungen();
    const anzahl = this.firmenAnzahl();
    for (let i = 0; i < this.altIds.length; i += 100) {
      const mails = await this.gmail.holeMetadaten(this.altIds.slice(i, i + 100).filter((id) => !this.db.istVerarbeitet(id)));
      const stapel: Array<{ mail: Mail; s: Signale; e: Entscheidung; plan: Plan }> = [];
      for (const m of mails) {
        const { r, plan, ziel } = await this.altEntscheiden(m, e, anzahl);
        if (r.signale.absender) this.db.absenderZaehlen({ adresse: r.signale.absender, domain: r.signale.domain, name: r.signale.anzeigename || r.signale.absender,
          gelesen: !m.labelIds.includes('UNREAD'), zeit: m.internalDate, kategorie: r.entscheidung.kategorie, listUnsub: r.signale.listUnsubscribe ? JSON.stringify(r.signale.listUnsubscribe) : null });
        if (ziel === 'pruefen' && plan) {
          this.db.zuPruefenMerken({ mailId: m.id, zeit: this.jetzt(), absender: r.signale.absender, name: r.signale.anzeigename,
            betreff: r.signale.betreff, snippet: m.snippet, kategorie: r.entscheidung.kategorie, sicherheit: r.entscheidung.sicherheit, begruendung: r.entscheidung.begruendung });
        }
        if (!plan || ziel === 'pruefen' || ziel === 'bleibt' && !plan.add.length) { this.db.markiereVerarbeitet(m.id, this.jetzt()); continue; }
        if (ziel === 'papierkorb') { this.altbestand.geschafft!.papierkorb++; this.altbestand.geschafft!.freiBytes += m.sizeEstimate ?? 0; }
        if (ziel === 'archiv') this.altbestand.geschafft!.archiv++;
        if (ziel === 'ordner') this.altbestand.geschafft!.ordner++;
        stapel.push({ mail: m, s: r.signale, e: r.entscheidung, plan });
      }
      const ids = await this.aus.ausfuehrenStapel(stapel, { durchlauf, trocken: e.trockenlauf });
      for (const m of mails) this.db.markiereVerarbeitet(m.id, this.jetzt());
      for (const id of ids.slice(-12)) this.emit('aktion', this.db.eintrag(id));
      this.altbestand.erledigt = Math.min(this.altIds.length, i + 100);
      this.emit('altbestand', { ...this.altbestand });
    }
    this.altbestand.phase = 'fertig';
    this.emit('altbestand', this.altbestand);
    return this.altbestand;
  }

  // ---------------- Rückgängig ----------------
  async rueckgaengig(id: number) {
    const e = this.db.eintrag(id);
    const r = await this.ausVorrang().rueckgaengig(id, this.jetzt());
    if (r.ok && e?.begruendung?.startsWith('Gelernt:')) this.lerneAusZurueck(e);
    return r;
  }
  durchlaufRueckgaengig(durchlauf: string) { return this.ausVorrang().durchlaufRueckgaengig(durchlauf); }
  /** Zurückholen ist ein Klick von Tiry → überholt die Hintergrund-Arbeit (sonst wartet er bis zu Minuten) */
  private _ausVorrang?: Ausfuehrer;
  private ausVorrang(): Ausfuehrer {
    if (!this.gmail.vorrang) return this.aus;
    return this._ausVorrang ??= new Ausfuehrer(this.gmail.vorrang, this.db, { eigeneAdresse: () => this.email, post: this.post, log: (s) => this.log(s) });
  }

  // ---------------- Scharf schalten ----------------
  /** Probelauf beenden – geht jederzeit (Tirys Entscheidung, 26.11.2026). Mails, die im Probelauf nur
   *  angezeigt wurden, werden dabei jetzt wirklich eingeordnet. Gibt die Anzahl dieser Mails zurück. */
  async scharfSchalten(): Promise<{ ok: boolean; grund?: string; nachgeholt: number }> {
    this.db.speichereEinstellungen({ trockenlauf: false });
    this.setStatus('laeuft');
    const ids = [...new Set(this.db.protokoll({ limit: 100000 }).filter((e) => e.trocken && e.status === 'ok'
      && !(e.aktionen.length === 1 && e.aktionen[0] === 'behalten')).map((e) => e.mailId))];
    for (const id of ids) this.db.vergiss(id);
    const nachgeholt = await this.verarbeiteIds(ids, `nach-probelauf-${new Date(this.jetzt()).toISOString()}`);
    void this.filterExport();
    return { ok: true, nachgeholt };
  }
  trockenlaufWieder() {
    this.db.speichereEinstellungen({ trockenlauf: true, trockenlaufSeit: this.jetzt() });
    this.setStatus('trockenlauf');
  }
}

export { KATEGORIEN };
export type { Aktion };
