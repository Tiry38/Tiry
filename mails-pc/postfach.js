import { mailBilder } from './mailBilder.js';
import { schonGegruesst } from './gruss.js';
import { trenneZitat, mitZitat, zitatVorschau } from './zitat.js';
import { strahl, nachruecken } from './licht.js';
const KAT = { wichtig: 'Wichtig', persoenlich: 'Persönlich', werbung: 'Werbung', newsletter: 'Newsletter', benachrichtigung: 'Info', spam: 'Spam', phishing: 'Betrug' };
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const SYMBOL = {
    INBOX: '<path d="M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z"/>',
    STARRED: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z"/>',
    SENT: '<path d="M4 12l16-8-6 16-3-7z"/>',
    DRAFT: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
    ALLE: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    SPAM: '<path d="M12 3l9 16H3zM12 10v4M12 17v.5"/>',
    TRASH: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    ordner: '<path d="M3 7h7l2 2h9v10H3z"/>',
};
/**
 * Liste ruhig aktualisieren: vorhandene Zeilen bleiben stehen (gleiche Mail, gleicher Inhalt = gleiches Element),
 * nur Neues/Geändertes wird ausgetauscht – in einem einzigen Schritt. So blinkt oder leert sich die Liste nie.
 */
function ruhigAbgleichen(ul, teile, binden) {
    const alt = new Map();
    for (const el of Array.from(ul.children))
        if (el.dataset.k2)
            alt.set(el.dataset.k2, el);
    const neu = teile.map((t) => {
        const e = alt.get(t.k);
        if (e && e.dataset.sig === t.html)
            return e;
        const tpl = document.createElement('template');
        tpl.innerHTML = t.html.trim();
        const el = tpl.content.firstElementChild;
        el.dataset.k2 = t.k;
        el.dataset.sig = t.html;
        binden(el);
        return el;
    });
    const kinder = ul.children;
    if (neu.length === kinder.length && neu.every((e, i) => kinder[i] === e))
        return;
    // Nur ändern, was sich geändert hat (kein Austausch der ganzen Liste) – sonst springt die Liste nach dem Löschen nach oben
    const scroller = [ul.closest('.pf-liste'), ul.closest('main'), document.scrollingElement].find((e) => e && e.scrollTop > 0) ?? null;
    const oben = scroller?.scrollTop ?? 0;
    const bleibt = new Set(neu);
    for (const c of Array.from(kinder))
        if (!bleibt.has(c))
            c.remove();
    neu.forEach((e, i) => { if (kinder[i] !== e)
        ul.insertBefore(e, kinder[i] ?? null); });
    if (scroller && scroller.scrollTop !== oben)
        scroller.scrollTop = oben;
}
/** Anhänge, die direkt angezeigt werden (Rest wird gespeichert). */
function vorschauBar(a) {
    return /^(application\/pdf|image\/(png|jpe?g|gif|webp|bmp)|text\/plain)$/i.test(a.mime) || /\.(pdf|png|jpe?g|gif|webp|bmp|txt)$/i.test(a.name);
}
export class PostfachUI {
    wurzel;
    api;
    melde;
    aufraeumer;
    gehe;
    ordner = [];
    aktiv = 'INBOX';
    suche = '';
    zeilen = [];
    weiter;
    offen = null;
    laedt = false;
    ladeLauf = 0;
    zaehlTimer;
    fernListe = 0;
    /** Rückgängig für die letzte Postfach-Aktion – sagt ehrlich, ob etwas zurückkam. */
    zurueckHolen = async () => {
        try {
            const n = await this.api.rufe('pfRueckgaengig');
            this.melde(n === 0 ? 'Nichts zum Zurückholen.' : 'Zurückgeholt.');
        }
        catch (e) {
            this.melde(`Zurückholen hat nicht geklappt: ${e.message}`);
        }
        void this.laden();
        void this.ordnerLaden();
    };
    constructor(wurzel, api, melde, aufraeumer = () => ({ probe: true, weg: 0, pruefen: 0 }), gehe = () => { }) {
        this.wurzel = wurzel;
        this.api = api;
        this.melde = melde;
        this.aufraeumer = aufraeumer;
        this.gehe = gehe;
    }
    /** Grundgerüst einmal aufbauen. */
    async zeigen() {
        if (!this.wurzel.querySelector('.pf')) {
            this.wurzel.innerHTML = `
        <div class="pf" data-offen="nein">
          <aside class="pf-ordner" aria-label="Ordner">
            <button class="knopf voll gross pf-neu" data-pf="neu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Neue Mail</button>
            <label class="pf-osuche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg><span class="unsichtbar">Ordner suchen</span><input type="search" id="pf-osuche" placeholder="Ordner suchen" autocomplete="off"></label>
            <div class="pf-wahlchip" id="pf-wahlchip" role="status" hidden></div>
            <nav id="pf-ordnerliste"></nav>
          </aside>
          <section class="pf-liste" aria-label="Mails">
            <div class="pf-kopf">
              <div class="pf-kopfzeile">
              <button class="einklappen pf-ordner-knopf" id="pf-ordner-knopf" aria-label="Ordner ein-/ausklappen" title="Ordner ein-/ausklappen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
              <label class="pf-suche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>
                <span class="unsichtbar">Suchen</span><input type="search" id="pf-suche" placeholder="In diesem Ordner suchen"></label>
              <button class="knopf voll pf-neu-klein" data-pf="neu-klein" aria-label="Neue Mail" title="Neue Mail"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Neu</span></button>
              </div>
              <select id="pf-ordnerwahl" aria-label="Ordner"></select>
            </div>
            <div class="pf-titelzeile"><h1 class="pf-titel" id="pf-titel">Posteingang</h1>
              <div class="pf-titelknoepfe">
                <button class="knopf klein pf-alles" id="pf-gelesen" title="Alle Mails hier als gelesen markieren"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12.5l4 4 8-9M10 16.5l1 1 9-10"/></svg>Alle gelesen</button>
                <button class="knopf klein pf-alles pf-spamweg" id="pf-spamweg" hidden title="Alle Mails im Spam in den Papierkorb legen (30 Tage zurückholbar)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>Alles löschen</button>
                <button class="knopf klein pf-alles pf-spamweg" id="pf-trashweg" hidden title="Alles im Papierkorb endgültig löschen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>Papierkorb leeren</button>
                <button class="knopf klein pf-alles" id="pf-alles" title="Alle Mails aus dem Posteingang in ihre Ordner verteilen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h6l2 2h10v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM12 11v5M9.5 13.5 12 16l2.5-2.5"/></svg>Alles einordnen</button>
              </div></div>
            <div class="pf-einordnen" id="pf-einordnen" hidden></div>
            <ol class="pf-zeilen" id="pf-zeilen"></ol>
            <button class="knopf pf-mehr" id="pf-mehr" hidden>Ältere Mails laden</button>
          </section>
          <section class="pf-lesen" id="pf-lesen" aria-label="Mail"><div class="pf-leer"><b>Wähl links eine Mail aus.</b><span>Sie erscheint hier.</span></div></section>
        </div>`;
            let t;
            $('#pf-suche', this.wurzel).addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { this.suche = e.target.value.trim(); void this.laden(); }, 350); });
            $('#pf-ordnerwahl', this.wurzel).addEventListener('change', (e) => this.ordnerWaehlen(e.target.value));
            $('#pf-mehr', this.wurzel).addEventListener('click', () => void this.laden(true));
            // Ordner-Spalte ein-/ausklappen, Wahl merken
            const pf = $('.pf', this.wurzel);
            try {
                pf.dataset.spalte = localStorage.getItem('pf-ordner') ?? 'auf';
            }
            catch {
                pf.dataset.spalte = 'auf';
            }
            $('#pf-ordner-knopf', this.wurzel).addEventListener('click', () => {
                pf.dataset.spalte = pf.dataset.spalte === 'zu' ? 'auf' : 'zu';
                try {
                    localStorage.setItem('pf-ordner', pf.dataset.spalte);
                }
                catch { /* egal */ }
            });
            this.wurzel.querySelector('[data-pf="neu"]').addEventListener('click', () => this.schreiben({}));
            this.wurzel.querySelector('[data-pf="neu-klein"]').addEventListener('click', () => this.schreiben({}));
            $('#pf-alles', this.wurzel).addEventListener('click', () => void this.allesEinordnen());
            $('#pf-gelesen', this.wurzel).addEventListener('click', () => void this.alleGelesen());
            $('#pf-spamweg', this.wurzel).addEventListener('click', () => void this.spamLeeren());
            $('#pf-trashweg', this.wurzel).addEventListener('click', () => void this.papierkorbLeeren());
            // Esc hebt eine Ordner-Auswahl auf (nicht, wenn gerade ein Fenster oder das Schreiben offen ist)
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape' || !this.wahlModus || document.querySelector('dialog[open], .tm-schreiben') || this.wurzel.closest('[hidden]'))
                    return;
                this.auswahlAufheben();
            });
            $('#pf-osuche', this.wurzel).addEventListener('input', () => this.ordnerFiltern());
            $('#pf-osuche', this.wurzel).addEventListener('keydown', (e) => {
                // Enter öffnet den ersten Treffer
                if (e.key === 'Enter')
                    this.wurzel.querySelector('#pf-ordnerliste li:not([hidden]) button[data-ordner]')?.click();
                if (e.key === 'Escape') {
                    e.target.value = '';
                    this.ordnerFiltern();
                }
            });
        }
        await this.ordnerLaden();
        await this.laden();
    }
    /** Ordnerliste links nach Namen filtern (Groß/Klein egal). */
    ordnerFiltern() {
        const q = (this.wurzel.querySelector('#pf-osuche')?.value ?? '').trim().toLocaleLowerCase('de');
        const liste = $('#pf-ordnerliste', this.wurzel);
        liste.dataset.suche = q ? 'ja' : '';
        let treffer = 0;
        for (const li of liste.querySelectorAll('li.pf-oli')) {
            const name = li.querySelector('button[data-ordner] span')?.textContent?.toLocaleLowerCase('de') ?? '';
            const ja = !q || name.includes(q);
            li.hidden = !ja;
            if (ja)
                treffer++;
        }
        for (const ul of liste.querySelectorAll('ul')) {
            const leer = ![...ul.children].some((c) => !c.hidden);
            ul.hidden = leer;
            const kopf = ul.previousElementSibling;
            if (kopf?.tagName === 'H2')
                kopf.hidden = leer;
        }
        let hinweis = liste.querySelector('.pf-okein');
        if (q && !treffer) {
            if (!hinweis) {
                hinweis = document.createElement('p');
                hinweis.className = 'pf-okein';
                liste.prepend(hinweis);
            }
            hinweis.textContent = `Kein Ordner mit „${q}“.`;
        }
        else
            hinweis?.remove();
    }
    async ordnerLaden() {
        try {
            this.ordner = await this.api.rufe('pfOrdner');
        }
        catch (e) {
            this.melde(e.message);
            return;
        }
        const gruppe = (art, titel) => {
            const os = this.ordner.filter((o) => art.includes(o.art));
            if (!os.length)
                return '';
            const waehlbar = art.includes('firma');
            const kopf = titel ? `<h2 class="pf-okopf">${titel}${waehlbar ? `<button class="pf-wahl-knopf" data-wahlmodus aria-pressed="${this.wahlModus}">${this.wahlModus ? 'Fertig' : 'Auswählen'}</button>` : ''}</h2>` : '';
            return `${kopf}<ul>${os.map((o) => `<li class="pf-oli">${waehlbar && this.wahlModus && (o.art === 'firma' || o.art === 'eigen') ? `<label class="pf-ohaken"><input type="checkbox" data-owahl="${h(o.id)}" ${this.gewaehlt.has(o.id) ? 'checked' : ''} aria-label="${h(o.name)} auswählen"></label>` : ''}<button data-ordner="${h(o.id)}" ${o.id === this.aktiv ? 'aria-current="page"' : ''}>
        <svg viewBox="0 0 24 24" aria-hidden="true">${SYMBOL[o.id] ?? SYMBOL.ordner}</svg><span>${h(o.name)}</span>${o.ungelesen ? `<b title="Nur die ${o.ungelesen} ungelesenen zeigen">${o.ungelesen}</b>` : ''}</button>${o.art === 'firma' || o.art === 'eigen' ? `<button class="pf-oweg" data-oweg="${h(o.id)}" aria-label="Ordner ${h(o.name)} löschen" title="Ordner samt Mails löschen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>` : ''}</li>`).join('')}</ul>`;
        };
        const a = this.aufraeumer();
        $('#pf-ordnerliste', this.wurzel).innerHTML = gruppe(['system'], '') + gruppe(['firma', 'eigen'], 'Deine Ordner') + gruppe(['sorte'], 'Sortiert') + `
      <div class="pf-aufr"><div class="pf-aufr-kopf"><span class="marke-zeichen" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><b>Aufräumer</b></div>
        <p>${a.probe ? `Probelauf – heute würde ich <b>${a.weg}</b> Mails wegräumen.` : `Heute <b>${a.weg}</b> Mails weggeräumt.`}${a.pruefen ? ` <b>${a.pruefen}</b> warten auf dich.` : ''}</p>
        <button class="knopf klein voll" data-gehe="cockpit">Aufräumen öffnen</button></div>`;
        this.wurzel.querySelector('[data-gehe]')?.addEventListener('click', () => this.gehe('cockpit'));
        for (const b of this.wurzel.querySelectorAll('button[data-ordner]')) {
            b.addEventListener('click', (ev) => {
                // im Auswahl-Modus: Antippen des Ordners setzt/entfernt den Haken
                // auch im Auswahl-Modus öffnet der Name den Ordner – nur das Kästchen setzt den Haken
                // Klick auf die Zahl: genau die ungelesenen Mails dieses Ordners zeigen
                const zahl = ev.target.closest('b');
                const feld = this.wurzel.querySelector('#pf-suche');
                if (zahl) {
                    this.suche = b.dataset.ordner === 'INBOX' ? 'is:unread in:inbox' : `is:unread label:${(this.ordner.find((o) => o.id === b.dataset.ordner)?.name ?? '').replace(/\s+/g, '-')}`;
                    if (feld)
                        feld.value = this.suche;
                }
                else if (this.suche) {
                    this.suche = '';
                    if (feld)
                        feld.value = '';
                } // Ordner gewählt → Suche beenden, nur diesen Ordner zeigen
                this.ordnerWaehlen(b.dataset.ordner);
            });
        }
        for (const b of this.wurzel.querySelectorAll('[data-oweg]'))
            b.addEventListener('click', (e) => { e.stopPropagation(); void this.ordnerLoeschen(b.dataset.oweg); });
        // Mehrere Ordner auswählen und auf einmal löschen
        this.wurzel.querySelector('[data-wahlmodus]')?.addEventListener('click', () => { this.wahlModus = !this.wahlModus; if (!this.wahlModus)
            this.gewaehlt.clear(); void this.ordnerLaden(); });
        for (const c of this.wurzel.querySelectorAll('[data-owahl]'))
            c.addEventListener('change', () => { if (c.checked)
                this.gewaehlt.add(c.dataset.owahl);
            else
                this.gewaehlt.delete(c.dataset.owahl); this.wahlLeiste(); });
        this.wahlLeiste();
        this.ordnerFiltern();
        $('#pf-ordnerwahl', this.wurzel).innerHTML = this.ordner.map((o) => `<option value="${h(o.id)}" ${o.id === this.aktiv ? 'selected' : ''}>${h(o.name)}${o.ungelesen ? ` (${o.ungelesen})` : ''}</option>`).join('');
    }
    ordnerWaehlen(id) {
        this.aktiv = id;
        this.offen = null;
        for (const b of this.wurzel.querySelectorAll('button[data-ordner]'))
            b.toggleAttribute('aria-current', b.dataset.ordner === id);
        this.wurzel.querySelector('#pf-ordnerwahl').value = id;
        $('.pf', this.wurzel).dataset.offen = 'nein';
        void this.laden();
    }
    /** Liste laden (mehr = nächste Seite anhängen). */
    /** Erste sichtbare Mailzeile merken (bevor die Liste aufgefrischt wird). */
    leseAnker() {
        const ol = $('#pf-zeilen', this.wurzel);
        const scroller = [ol.closest('.pf-liste'), ol.closest('main'), document.scrollingElement].find((e) => e && e.scrollTop > 0);
        if (!scroller)
            return null; // ganz oben: neue Mails dürfen oben erscheinen
        const oben = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
        for (const z of ol.querySelectorAll('.pf-zeile[data-id]')) {
            const t = z.getBoundingClientRect().top;
            if (t >= oben)
                return { id: z.dataset.id, top: t, el: scroller };
        }
        return null;
    }
    /** Nach dem Auffrischen dieselbe Zeile an dieselbe Stelle rücken. */
    ankerHalten(a) {
        const z = this.wurzel.querySelector(`.pf-zeile[data-id="${CSS.escape(a.id)}"]`);
        if (!z)
            return;
        const d = z.getBoundingClientRect().top - a.top;
        if (Math.abs(d) >= 1)
            a.el.scrollTop += d;
    }
    /** Zuletzt gesehene Listen je Ordner/Suche – für sofortiges Umschalten. */
    listen = new Map();
    async laden(mehr = false) {
        // Laufnummer statt Sperre: jeder Aufruf lädt, gezeichnet wird nur das Ergebnis des jüngsten (schneller Ordnerwechsel zeigt nie den falschen Ordner)
        if (mehr && this.laedt)
            return; // „Ältere laden“ nicht doppelt
        const lauf = ++this.ladeLauf;
        let anker = null;
        this.laedt = true;
        const ol = $('#pf-zeilen', this.wurzel);
        const name = this.ordner.find((o) => o.id === this.aktiv)?.name ?? 'Posteingang';
        // Suche gilt im gewählten Ordner – Titel sagt wo; der Ordner bleibt links markiert
        $('#pf-titel', this.wurzel).textContent = this.suche ? (this.aktiv === 'ALLE' ? `„${this.suche}“ im ganzen Postfach` : `„${this.suche}“ in ${name}`) : name;
        for (const b of this.wurzel.querySelectorAll('button[data-ordner]'))
            b.toggleAttribute('aria-current', b.dataset.ordner === this.aktiv);
        $('#pf-alles', this.wurzel).hidden = this.aktiv !== 'INBOX' || !!this.suche;
        $('#pf-gelesen', this.wurzel).hidden = ['SENT', 'TRASH', 'DRAFT', 'SPAM'].includes(this.aktiv) || !!this.suche;
        $('#pf-spamweg', this.wurzel).hidden = this.aktiv !== 'SPAM' || !!this.suche;
        $('#pf-trashweg', this.wurzel).hidden = this.aktiv !== 'TRASH' || !!this.suche;
        // Sofort zeigen, was wir von diesem Ordner schon kennen – frische Liste kommt im Hintergrund nach
        const schluessel = `${this.aktiv}|${this.suche}`;
        const bekannt = this.listen.get(schluessel);
        if (!mehr) {
            if (bekannt) {
                this.zeilen = bekannt.zeilen;
                this.weiter = bekannt.weiter;
                this.listeZeichnen();
            }
            else
                ol.innerHTML = '<li class="pf-lade">Lade Mails …</li>';
        }
        try {
            const r = await this.api.rufe('pfListe', this.aktiv, this.suche, mehr ? this.weiter : undefined);
            if (lauf !== this.ladeLauf || `${this.aktiv}|${this.suche}` !== schluessel)
                return; // inzwischen neuer Aufruf / anderer Ordner
            if (mehr) {
                this.zeilen = [...this.zeilen, ...r.zeilen.filter((z) => !this.zeilen.some((x) => x.id === z.id))];
                this.weiter = r.weiter;
            }
            else if (bekannt && this.zeilen.length > r.zeilen.length && r.zeilen.length) {
                // Auffrischen (z. B. neue Mail): erste Seite erneuern, schon geladene ältere Mails behalten – keine Sprünge in der Liste
                const neu = new Set(r.zeilen.map((z) => z.id)), grenze = r.zeilen[r.zeilen.length - 1].datum;
                this.zeilen = [...r.zeilen, ...this.zeilen.filter((z) => !neu.has(z.id) && z.datum <= grenze)];
                anker = this.leseAnker();
            }
            else {
                this.zeilen = r.zeilen;
                this.weiter = r.weiter;
            }
            this.listen.set(schluessel, { zeilen: this.zeilen, weiter: this.weiter });
            this.listeZeichnen();
            if (anker)
                this.ankerHalten(anker);
            void this.api.rufe('pfVorladen', this.zeilen.slice(0, 8).map((z) => z.id)).catch(() => { });
        }
        catch (e) {
            if (lauf === this.ladeLauf)
                ol.innerHTML = `<li class="pf-lade">Konnte nicht laden: ${h(e.message)}</li>`;
        }
        finally {
            if (lauf === this.ladeLauf)
                this.laedt = false;
        }
    }
    datum(t) {
        const d = new Date(t), heute = new Date();
        if (d.toDateString() === heute.toDateString())
            return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
        const gestern = new Date(heute);
        gestern.setDate(heute.getDate() - 1);
        if (d.toDateString() === gestern.toDateString())
            return 'Gestern';
        return d.toLocaleDateString('de-DE', d.getFullYear() === heute.getFullYear() ? { day: '2-digit', month: 'short' } : { day: '2-digit', month: '2-digit', year: '2-digit' });
    }
    gruppe(t) {
        const d = new Date(t), heute = new Date();
        heute.setHours(0, 0, 0, 0);
        const tage = Math.floor((heute.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400_000);
        return tage <= 0 ? 'Heute' : tage === 1 ? 'Gestern' : tage < 7 ? 'Diese Woche' : tage < 31 ? 'Diesen Monat' : 'Älter';
    }
    listeZeichnen() {
        const ol = $('#pf-zeilen', this.wurzel);
        if (!this.zeilen.length) {
            ol.innerHTML = `<li class="pf-lade">${this.suche ? 'Nichts gefunden.' : 'Hier ist nichts. Aufgeräumt!'}</li>`;
            $('#pf-mehr', this.wurzel).hidden = true;
            return;
        }
        let letzte = '';
        const teile = [];
        for (const z of this.zeilen) {
            const g = this.gruppe(z.datum);
            if (g !== letzte) {
                teile.push({ k: `g:${g}`, html: `<li class="pf-gruppe">${g}</li>` });
                letzte = g;
            }
            teile.push({ k: z.id, html: `<li class="pf-li"><div role="button" tabindex="0" class="pf-zeile ${z.ungelesen ? 'neu' : ''} ${z.id === this.offen ? 'offen' : ''}" data-id="${h(z.id)}" data-k="${z.kategorie ?? ''}" title="Zum Verschieben in einen Ordner links ziehen">
        <i class="strich"></i>
        <span class="pf-von">${h(z.von)}</span><span class="pf-zeit">${this.datum(z.datum)}</span>
        <span class="pf-betreff">${z.stern ? '<span class="pf-stern" aria-label="Stern">★</span> ' : ''}${h(z.betreff || '(ohne Betreff)')}</span>
        <span class="pf-vorschau">${h(z.vorschau)}</span>
        ${z.kategorie ? `<span class="pf-kat">${KAT[z.kategorie]}</span>` : ''}
      </div>${this.aktiv === 'TRASH' || this.aktiv === 'SPAM'
                    ? `<button class="pf-weg pf-zurueck-knopf" data-zurueck="${h(z.id)}" aria-label="Zurück in den Posteingang" title="Zurück in den Posteingang"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>`
                    : `<button class="pf-weg" data-weg="${h(z.id)}" aria-label="In den Papierkorb" title="In den Papierkorb"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>`}</li>` });
        }
        ruhigAbgleichen(ol, teile, (li) => this.zeileBinden(li));
        $('#pf-mehr', this.wurzel).hidden = !this.weiter;
    }
    /** Klick, Vorladen, Ziehen und Papierkorb an einer (neuen) Zeile anbringen. */
    zeileBinden(li) {
        for (const b of li.querySelectorAll('.pf-zeile')) {
            b.addEventListener('click', () => void this.oeffnen(b.dataset.id));
            b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                void this.oeffnen(b.dataset.id);
            } });
            b.addEventListener('mouseenter', () => void this.api.rufe('pfVorladen', [b.dataset.id]).catch(() => { }));
            // Ziehen & Ablegen mit eigener Maus-Logik (zuverlässiger als das eingebaute Ziehen des Browsers)
            b.addEventListener('pointerdown', (e) => { if (e.button === 0)
                this.ziehStart(e, b); });
        }
        for (const b of li.querySelectorAll('[data-weg]'))
            b.addEventListener('click', (e) => { e.stopPropagation(); void this.wegwerfen(b.dataset.weg); });
        for (const b of li.querySelectorAll('[data-zurueck]'))
            b.addEventListener('click', (e) => { e.stopPropagation(); void this.zurueckInPosteingang(b.dataset.zurueck); });
    }
    async oeffnen(id) {
        // Entwurf: direkt im Schreibfenster weiterschreiben
        if (this.aktiv === 'DRAFT') {
            try {
                this.schreiben(await this.api.rufe('pfEntwurfOeffnen', id));
            }
            catch (e) {
                this.melde(e.message);
            }
            return;
        }
        this.offen = id;
        for (const b of this.wurzel.querySelectorAll('.pf-zeile'))
            b.classList.toggle('offen', b.dataset.id === id);
        const z = this.zeilen.find((x) => x.id === id);
        const warNeu = !!z?.ungelesen;
        if (z && z.ungelesen) {
            z.ungelesen = false;
            this.wurzel.querySelector(`.pf-zeile[data-id="${CSS.escape(id)}"]`)?.classList.remove('neu');
        }
        $('.pf', this.wurzel).dataset.offen = 'ja';
        const ziel = $('#pf-lesen', this.wurzel);
        // Kopf sofort aus der Liste zeigen – der Inhalt kommt (meist schon vorgeladen) direkt hinterher
        ziel.innerHTML = z ? `<div class="pf-kopf-vorab"><h2>${h(z.betreff || '(ohne Betreff)')}</h2><p>${h(z.von)}</p></div>` : '';
        let m;
        if (warNeu) {
            clearTimeout(this.zaehlTimer);
            this.zaehlTimer = setTimeout(() => void this.ordnerLaden(), 1500);
        }
        try {
            m = await this.api.rufe('pfLesen', id);
        }
        catch (e) {
            ziel.innerHTML = `<div class="pf-leer"><b>Konnte die Mail nicht öffnen.</b><span>${h(e.message)}</span></div>`;
            return;
        }
        if (this.offen !== id)
            return;
        const sperre = m.kategorie === 'phishing';
        // Bilder immer anzeigen – nur bei Spam/Betrug bleiben sie blockiert (sonst erfährt der Absender, dass die Adresse echt ist)
        const bilderAn = m.bilderAuto && m.kategorie !== 'spam' && m.kategorie !== 'phishing';
        const groesse = (n) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
        const anh = m.anhaenge.filter((a) => !a.inline || !/^image\//.test(a.mime));
        const mehrere = (m.an.split(',').length + (m.cc ? m.cc.split(',').length : 0)) > 1;
        ziel.innerHTML = `
      <div class="pf-werkzeug" role="toolbar" aria-label="Aktionen">
        <button class="knopf klein pf-zurueck" data-tat="zurueck" aria-label="Zurück zur Liste" title="Zurück"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button class="knopf klein voll" data-tat="antworten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6l-6 6 6 6M4 12h10a6 6 0 016 6"/></svg>Antworten</button>
        ${mehrere ? '<button class="knopf klein" data-tat="allen" title="Allen antworten">Allen</button>' : ''}
        <button class="knopf klein symbol" data-tat="weiter" title="Weiterleiten" aria-label="Weiterleiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6l6 6-6 6M20 12H10a6 6 0 00-6 6"/></svg></button>
        <span class="pf-trenn"></span>
        ${this.aktiv === 'TRASH' || this.aktiv === 'SPAM'
            ? '<button class="knopf klein" data-tat="posteingang">In den Posteingang</button>'
            : '<button class="knopf klein symbol" data-tat="archiv" title="Archiv – raus aus dem Posteingang" aria-label="Archiv"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4"/></svg></button>'}
        <button class="knopf klein symbol" data-tat="verschieben" title="In Ordner verschieben" aria-label="In Ordner verschieben"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h7l2 2h9v10H3zM12 14h6M15 11l3 3-3 3"/></svg></button>
        <button class="knopf klein symbol ${m.labelIds.includes('STARRED') ? 'an' : ''}" data-tat="${m.labelIds.includes('STARRED') ? 'sternWeg' : 'stern'}" title="${m.labelIds.includes('STARRED') ? 'Stern entfernen' : 'Mit Stern markieren'}" aria-label="Stern" aria-pressed="${m.labelIds.includes('STARRED')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z"/></svg></button>
        <button class="knopf klein symbol" data-tat="ungelesen" title="Als ungelesen markieren" aria-label="Als ungelesen markieren"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h14v12H3zM3 7l7 5 7-5"/><circle cx="19.5" cy="5.5" r="2.5"/></svg></button>
        ${this.aktiv === 'TRASH' ? '' : '<button class="knopf klein symbol weg" data-tat="papierkorb" title="In den Papierkorb (30 Tage zurückholbar)" aria-label="In den Papierkorb"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg></button>'}
      </div>
      <header class="pf-mailkopf" data-k="${m.kategorie ?? ''}">
        <h2>${h(m.betreff || '(ohne Betreff)')}</h2>
        <p><b>${h(m.von)}</b> <span>&lt;${h(m.vonAdresse)}&gt;</span></p>
        <p class="pf-an">${m.an ? `an ${h(m.an)} · ` : ''}${m.cc ? `Cc ${h(m.cc)} · ` : ''}${new Date(m.datum).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
        ${m.kategorie ? `<span class="pf-kat">${KAT[m.kategorie]}</span>` : ''}
      </header>
      ${m.warnung ? `<p class="pf-warnung">${h(m.warnung)}${sperre ? ' Links sind gesperrt.' : ''}</p>` : ''}
      ${m.fernBilder && !bilderAn ? '<p class="pf-bilder" id="pf-bilder">Bilder aus dem Internet sind blockiert – so merkt der Absender nicht, dass du die Mail geöffnet hast. <button class="knopf klein" data-tat="bilder">Bilder anzeigen</button></p>' : ''}
      ${anh.length ? `<ul class="pf-anhaenge">${anh.map((a, i) => `<li><button class="knopf klein" data-anhang="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12l6-6a3 3 0 014 4l-8 8a5 5 0 01-7-7l7-7"/></svg>${h(a.name)} <small>${groesse(a.groesse)}</small></button></li>`).join('')}</ul>` : ''}
      <iframe class="pf-inhalt" id="pf-inhalt" title="Inhalt der Mail" sandbox="allow-popups allow-popups-to-escape-sandbox" src="${m.anzeigeUrl}?bilder=${bilderAn ? 1 : 0}&sperre=${sperre ? 1 : 0}"></iframe>`;
        ziel.querySelectorAll('[data-tat]').forEach((b) => b.addEventListener('click', () => void this.tat(b.dataset.tat, m)));
        ziel.querySelectorAll('[data-anhang]').forEach((b) => b.addEventListener('click', async () => {
            const a = anh[Number(b.dataset.anhang)];
            if (await this.kannVorschau() && vorschauBar(a)) {
                this.anhangZeigen(id, a);
                return;
            }
            try {
                await this.api.rufe('pfAnhangSpeichern', id, a);
            }
            catch (e) {
                this.melde(e.message);
            }
        }));
    }
    /** Kann das installierte Programm Anhänge anzeigen? (Ältere Programme liefern nur Bilder – dann wie bisher speichern.) */
    vorschauOk;
    kannVorschau() {
        return this.vorschauOk ??= this.api.rufe('updateStand').then((s) => !!s?.vorschau).catch(() => false);
    }
    /** Anhang als Vorschau über der Mail – Speichern bleibt einen Klick entfernt, Esc oder × schließt. */
    anhangZeigen(mailId, a) {
        document.querySelector('.pf-ansicht')?.remove();
        const url = `tmail://anhang/${encodeURIComponent(mailId)}/${encodeURIComponent(a.anhangId)}/${encodeURIComponent(a.name)}?mime=${encodeURIComponent(a.mime)}&name=${encodeURIComponent(a.name)}`;
        const el = document.createElement('div');
        el.className = 'pf-ansicht';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-label', `Vorschau: ${a.name}`);
        el.innerHTML = `<div class="pf-ansicht-kopf"><b title="${h(a.name)}">${h(a.name)}</b>
        <button class="knopf klein" data-ansicht="speichern"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Speichern</button>
        <button class="knopf klein symbol" data-ansicht="zu" title="Schließen (Esc)" aria-label="Vorschau schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <iframe class="pf-ansicht-blatt" title="${h(a.name)}" src="${url}"></iframe>`;
        const zu = () => { el.remove(); document.removeEventListener('keydown', esc, true); };
        const esc = (e) => { if (!el.isConnected) {
            document.removeEventListener('keydown', esc, true);
            return;
        } if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            zu();
        } };
        document.addEventListener('keydown', esc, true);
        el.querySelector('[data-ansicht="zu"]').addEventListener('click', zu);
        el.querySelector('[data-ansicht="speichern"]').addEventListener('click', async () => {
            try {
                await this.api.rufe('pfAnhangSpeichern', mailId, a);
            }
            catch (e) {
                this.melde(e.message);
            }
        });
        const lesen = $('.pf-lesen', this.wurzel);
        lesen.scrollTop = 0;
        lesen.append(el);
        el.querySelector('[data-ansicht="zu"]').focus();
    }
    async tat(t, m) {
        const ids = [m.id];
        if (t === 'zurueck') {
            $('.pf', this.wurzel).dataset.offen = 'nein';
            return;
        }
        if (t === 'bilder') {
            $('#pf-inhalt', this.wurzel).src = `${m.anzeigeUrl}?bilder=1&sperre=${m.kategorie === 'phishing' ? 1 : 0}`;
            $('#pf-bilder', this.wurzel).remove();
            return;
        }
        if (t === 'antworten' || t === 'allen' || t === 'weiter') {
            try {
                return this.schreiben(await this.api.rufe('pfVorlage', m.id, t));
            }
            catch (e) {
                this.melde(`Konnte das Schreibfenster nicht öffnen: ${e.message}`);
                return;
            }
        }
        if (t === 'verschieben')
            return this.verschieben(ids);
        const text = { archiv: 'Ins Archiv verschoben.', papierkorb: 'In den Papierkorb gelegt.', stern: 'Stern gesetzt.', sternWeg: 'Stern entfernt.', ungelesen: 'Als ungelesen markiert.', posteingang: 'Zurück im Posteingang.' }[t];
        const weg = ['archiv', 'papierkorb', 'posteingang'].includes(t);
        if (weg)
            this.weg(m.id, t === 'papierkorb' ? 'zerfall' : this.ordnerKnopf(t === 'archiv' ? 'ALLE' : 'INBOX')); // sofort – Gmail bekommt es im Hintergrund
        this.melde(text);
        try {
            await this.api.rufe('pfAktion', ids, t);
            if (t === 'stern' || t === 'sternWeg') {
                const an = t === 'stern';
                if (an) {
                    if (!m.labelIds.includes('STARRED'))
                        m.labelIds.push('STARRED');
                }
                else
                    m.labelIds = m.labelIds.filter((l) => l !== 'STARRED');
                const k = this.wurzel.querySelector('#pf-lesen [data-tat="stern"], #pf-lesen [data-tat="sternWeg"]');
                if (k) {
                    k.dataset.tat = an ? 'sternWeg' : 'stern';
                    k.classList.toggle('an', an);
                    k.title = an ? 'Stern entfernen' : 'Mit Stern markieren';
                    k.setAttribute('aria-pressed', String(an));
                }
            }
            this.melde(text, this.zurueckHolen); // Rückgängig erst, wenn Gmail es wirklich gemacht hat
            if (!weg)
                void this.laden();
        }
        catch (e) {
            this.melde(`Hat nicht geklappt: ${e.message}`);
            void this.laden();
        }
    }
    /** Mail mit der Maus greifen: ab 6 px Bewegung schwebt eine Karte mit, der Ordner darunter leuchtet, Loslassen legt ab. */
    ziehStart(e, zeile) {
        const id = zeile.dataset.id, x0 = e.clientX, y0 = e.clientY;
        let bild = null, ziel = null, gezogen = false;
        const zielUnter = (x, y) => {
            const el = document.elementFromPoint(x, y)?.closest('.pf-ordner ul button[data-ordner]') ?? null;
            return el && el.dataset.ordner !== 'SENT' && el.dataset.ordner !== this.aktiv ? el : null;
        };
        const bewegen = (ev) => {
            if (!gezogen) {
                if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6)
                    return;
                gezogen = true;
                const z = this.zeilen.find((x) => x.id === id);
                bild = document.createElement('div');
                bild.className = 'pf-zieh-bild schwebt';
                bild.textContent = z ? `${z.von} – ${z.betreff || '(ohne Betreff)'}` : 'Mail';
                document.body.append(bild);
                zeile.classList.add('gezogen');
                this.wurzel.classList.add('zieht');
                document.body.style.cursor = 'grabbing';
            }
            bild.style.transform = `translate(${ev.clientX + 14}px, ${ev.clientY + 10}px)`;
            const neu = zielUnter(ev.clientX, ev.clientY);
            if (neu !== ziel) {
                ziel?.classList.remove('ablage');
                neu?.classList.add('ablage');
                ziel = neu;
            }
        };
        const ende = (ev) => {
            removeEventListener('pointermove', bewegen);
            removeEventListener('pointerup', ende);
            removeEventListener('pointercancel', ende);
            if (!gezogen)
                return;
            // der Klick nach dem Ziehen darf die Mail nicht öffnen
            zeile.addEventListener('click', (c) => { c.stopImmediatePropagation(); c.preventDefault(); }, { capture: true, once: true });
            bild?.remove();
            zeile.classList.remove('gezogen');
            this.wurzel.classList.remove('zieht');
            document.body.style.cursor = '';
            const t = zielUnter(ev.clientX, ev.clientY);
            ziel?.classList.remove('ablage');
            if (t) {
                t.classList.add('geschluckt');
                setTimeout(() => t.classList.remove('geschluckt'), 600);
                void this.ablegen(id, t.dataset.ordner);
            }
        };
        addEventListener('pointermove', bewegen);
        addEventListener('pointerup', ende);
        addEventListener('pointercancel', ende);
    }
    // Auswahl bleibt erhalten – auch nach einem Fehler oder dem Neustart fürs Update
    // Auswahl gilt nur, solange man damit arbeitet – nach einem Neustart ist sie weg (alte gespeicherte Auswahl wird gelöscht)
    gewaehlt = new Set((() => { try {
        localStorage.removeItem('ordnerAuswahl');
    }
    catch { /* egal */ } return []; })());
    wahlModus = this.gewaehlt.size > 0;
    auswahlMerken() { this.wahlChip(); }
    /** Schmale Zeile oben über den Ordnern – nur bei aktiver Auswahl: „3 ausgewählt · Abwählen“. */
    wahlChip() {
        const c = this.wurzel.querySelector('#pf-wahlchip');
        if (!c)
            return;
        const n = this.gewaehlt.size;
        c.hidden = !this.wahlModus;
        c.innerHTML = `<span>${n ? `<b>${n}</b> ausgewählt` : 'Auswahl aktiv'}</span><button data-abwaehlen title="Auswahl aufheben (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>${n ? 'Abwählen' : 'Beenden'}</button>`;
        c.querySelector('[data-abwaehlen]').addEventListener('click', () => this.auswahlAufheben());
    }
    /** Alle Haken weg und Auswahl-Modus aus – ein Klick (oder Esc). */
    auswahlAufheben() {
        if (!this.wahlModus && !this.gewaehlt.size)
            return;
        this.gewaehlt.clear();
        this.wahlModus = false;
        void this.ordnerLaden();
    }
    /** Leiste unten in der Ordner-Spalte: „3 Ordner löschen“. */
    wahlLeiste() {
        this.auswahlMerken();
        let l = this.wurzel.querySelector('.pf-wahl-leiste');
        if (!this.wahlModus) {
            l?.remove();
            return;
        }
        if (!l) {
            l = document.createElement('div');
            l.className = 'pf-wahl-leiste';
            $('#pf-ordnerliste', this.wurzel).after(l);
        }
        const n = this.gewaehlt.size;
        const waehlbar = this.ordner.filter((o) => o.art === 'firma' || o.art === 'eigen');
        const alle = n === waehlbar.length && n > 0;
        l.innerHTML = `<span>${n ? `<b>${n}</b> von ${waehlbar.length} Ordnern ausgewählt` : 'Ordner antippen zum Auswählen'}</span>
      <button class="knopf" data-allewahl>${alle ? 'Keine auswählen' : `Alle ${waehlbar.length} auswählen`}</button>
      <button class="knopf gefahr" data-mehrweg ${n ? '' : 'disabled'}>${n > 1 ? `${n} Ordner löschen` : 'Löschen'}</button>`;
        l.querySelector('[data-mehrweg]')?.addEventListener('click', () => void this.mehrereLoeschen());
        l.querySelector('[data-allewahl]')?.addEventListener('click', () => {
            if (alle)
                this.gewaehlt.clear();
            else
                for (const o of waehlbar)
                    this.gewaehlt.add(o.id);
            for (const c of this.wurzel.querySelectorAll('[data-owahl]'))
                c.checked = this.gewaehlt.has(c.dataset.owahl);
            this.wahlLeiste();
        });
    }
    /** Posteingang auf 0: jede Mail (auch ungelesen) in ihren Ordner. Läuft im Hintergrund weiter, Fortschritt oben in der Liste. */
    async allesEinordnen() {
        if (!(await this.frage('Alles einordnen?', `Jede Mail im Posteingang kommt in ihren Ordner – Firmen in den Firmen-Ordner, Leute nach „Privat“, Betrug in den Spam. Danach ist der Posteingang <b>leer</b>. <b>Gelöscht wird nichts</b>, ungelesene bleiben ungelesen, mit Stern bleibt drin. Neue Mails kommen weiter in den Posteingang. Ein Klick macht alles rückgängig.`, 'Ja, alles einordnen')))
            return;
        const knopf = $('#pf-alles', this.wurzel);
        knopf.disabled = true;
        const balken = $('#pf-einordnen', this.wurzel);
        balken.hidden = false;
        balken.innerHTML = '<p>Ich lese den Posteingang …</p><div class="fortschritt"><i></i></div>';
        // Zählwerk: die Zahl läuft Mail für Mail hoch (nicht in Sprüngen). Drei ehrliche Schritte:
        // Liste lesen („… Mails gefunden“) → Mails ansehen („X von Y angesehen“) → verschieben („Ich ordne ein … X von Y“).
        let ziel = 0, gezeigt = 0, gesamt = 0, modus = 'liste', letzteListe = 0, raf = 0, zuletzt = performance.now(), tempo = 60, bremse = 0;
        const zeichne = (t) => {
            const dt = Math.min(0.1, (t - zuletzt) / 1000);
            zuletzt = t;
            if (gezeigt < ziel)
                gezeigt = Math.min(ziel, gezeigt + Math.max(1, Math.round(tempo * dt + (ziel - gezeigt) * 0.04)));
            const p = balken.querySelector('p');
            if (!p)
                return;
            const z = `<b class="zaehlwerk">${gezeigt.toLocaleString('de-DE')}</b>`, g = gesamt.toLocaleString('de-DE');
            const text = modus === 'liste' ? (gesamt ? `Ich lese den Posteingang … ${z} Mails gefunden` : 'Ich lese den Posteingang …')
                : modus === 'lesen' ? `Ich sehe mir die Mails an … ${z} von ${g}` : `Ich ordne ein … ${z} von ${g}`;
            // nur wenn Google WIRKLICH bremst (das Programm weiß es), mit Restzeit – sonst kein Hinweis
            p.innerHTML = `${text}${bremse > 0 ? `<br><small>Google bremst gerade – es geht in ${Math.ceil(bremse / 1000)} s von selbst weiter.</small>` : ''}`;
            balken.querySelector('i').style.width = modus === 'liste' ? '2%' : `${Math.max(1, (gezeigt / Math.max(1, gesamt)) * (modus === 'lesen' ? 30 : 100))}%`;
            raf = gezeigt < ziel ? requestAnimationFrame(zeichne) : 0;
        };
        const neuZeichnen = () => { if (!raf) {
            zuletzt = performance.now();
            raf = requestAnimationFrame(zeichne);
        } };
        let letzteMeldung = performance.now();
        const wache = setInterval(async () => {
            try {
                const b = await this.api.rufe('googleBremse');
                if (b !== bremse) {
                    bremse = b;
                    neuZeichnen();
                }
            }
            catch { /* älteres Programm */ }
        }, 1500);
        window.__einordnen = (st) => {
            if (st.phase !== 'laeuft')
                return;
            const m = !st.gesamt || (!st.erledigt && st.gelesen === undefined) ? 'liste' : !st.erledigt && (st.gelesen ?? 0) < st.gesamt ? 'lesen' : 'ordnen';
            const wert = m === 'liste' ? st.gesamt : m === 'lesen' ? (st.gelesen ?? 0) : st.erledigt;
            if (m !== modus) {
                modus = m;
                gezeigt = 0;
                ziel = 0;
            }
            const jetzt = performance.now(), neu = wert - ziel;
            // so schnell zählen, dass die Zahl ungefähr bis zur nächsten Meldung ankommt
            if (neu > 0)
                tempo = Math.max(30, Math.min(4000, neu / Math.max(0.25, (jetzt - letzteMeldung) / 1000)));
            letzteMeldung = jetzt;
            ziel = wert;
            gesamt = st.gesamt;
            neuZeichnen();
            if (st.erledigt - letzteListe >= 1500) {
                letzteListe = st.erledigt;
                this.listen.clear();
                void this.laden();
            }
        };
        try {
            const r = await this.api.rufe('allesEinordnen');
            const grenze = /quota|rate ?limit|429/i.test(r.grund ?? '');
            const problem = r.fehler ? ` ${r.fehler.toLocaleString('de-DE')} Mails konnten NICHT verschoben werden – ${grenze ? 'Google bremst gerade (Anfrage-Grenze). In 2–3 Minuten nochmal drücken.' : `Grund: ${r.grund ?? 'unbekannt'}`}` : '';
            this.melde(r.gesamt ? `${r.gesamt.toLocaleString('de-DE')} Mails in ${r.ordner} Ordner verteilt.${problem || ' Posteingang leer.'}` : r.fehler ? `Nichts verschoben.${problem}` : 'Der Posteingang ist schon leer.', r.gesamt ? async () => {
                const n = await this.api.rufe('einordnenRueckgaengig');
                this.melde(`${n.toLocaleString('de-DE')} Mails sind zurück im Posteingang.`);
                this.listen.clear();
                void this.laden();
                void this.ordnerLaden();
            } : undefined);
        }
        catch (e) {
            this.melde(e.message);
        }
        finally {
            clearInterval(wache);
            window.__einordnen = null;
            balken.hidden = true;
            knopf.disabled = false;
            this.listen.clear();
            void this.laden();
            void this.ordnerLaden();
        }
    }
    /** „Alles einordnen“ läuft auf dem anderen Gerät: Fortschritt live über der Liste, Liste zieht mit. */
    fernEinordnen(d) {
        if (!d?.fern)
            return;
        const balken = this.wurzel.querySelector('#pf-einordnen');
        if (!balken)
            return;
        const geraet = d.fern === 'handy' ? 'am Handy' : 'am PC';
        if (d.phase === 'laeuft' || d.phase === 'zaehlt') {
            balken.hidden = false;
            balken.innerHTML = `<p><b>Live ${geraet}:</b> ordnet ein … <b>${d.erledigt.toLocaleString('de-DE')}</b> von ${d.gesamt.toLocaleString('de-DE')}</p><div class="fortschritt"><i></i></div>`;
            balken.querySelector('i').style.width = `${Math.max(3, Math.round((d.erledigt / Math.max(1, d.gesamt)) * 100))}%`;
        }
        else
            balken.hidden = true;
        // Liste nur nachziehen, wenn sie zu sehen ist – und höchstens alle 1500 Mails bzw. am Ende
        const laeuft = d.phase === 'laeuft' || d.phase === 'zaehlt';
        const erledigt = Number(d.erledigt) || 0;
        if (erledigt < this.fernListe)
            this.fernListe = 0;
        if (laeuft && erledigt - this.fernListe < 1500)
            return;
        this.fernListe = laeuft ? erledigt : 0;
        this.listen.clear();
        if (this.wurzel.closest('[hidden]') || document.hidden)
            return;
        void this.laden();
        if (d.phase === 'fertig')
            void this.ordnerLaden();
    }
    /** Alle Mails im aktuellen Ordner als gelesen markieren – mit Rückgängig. */
    /** Spam-Ordner leeren: alles in den Papierkorb, mit Rückfrage und „Rückgängig“. */
    async spamLeeren() {
        const o = this.ordner.find((x) => x.id === 'SPAM');
        const n = Math.max(this.zeilen.length, o ? Number(o.gesamt ?? 0) : 0);
        if (!(await this.frage('Spam leeren?', `${n > this.zeilen.length ? `${n.toLocaleString('de-DE')} Mails` : 'Alle Mails'} im Spam kommen in den Papierkorb. Dort kannst du sie noch 30 Tage zurückholen. Mails mit Stern bleiben.`, 'Alles löschen')))
            return;
        const k = $('#pf-spamweg', this.wurzel);
        k.disabled = true;
        // sofort leer zeigen (ohne Animation) – Google arbeitet im Hintergrund
        this.zeilen = [];
        this.listeZeichnen();
        this.melde('Lösche den Spam …');
        try {
            const weg = await this.api.rufe('pfSpamLeeren');
            this.listen.clear();
            this.melde(weg ? `${weg.toLocaleString('de-DE')} ${weg === 1 ? 'Spam-Mail' : 'Spam-Mails'} im Papierkorb.` : 'Im Spam war nichts.', weg ? this.zurueckHolen : undefined);
            void this.ordnerLaden();
        }
        catch (e) {
            this.melde(`Hat nicht geklappt: ${e.message}`);
            void this.laden();
        }
        finally {
            k.disabled = false;
        }
    }
    /** Papierkorb endgültig leeren – mit klarer Rückfrage, nicht rückgängig zu machen. */
    async papierkorbLeeren() {
        const o = this.ordner.find((x) => x.id === 'TRASH');
        const n = Math.max(this.zeilen.length, Number(o?.gesamt ?? 0));
        if (!(await this.frage('Papierkorb endgültig leeren?', `${n > this.zeilen.length ? `${n.toLocaleString('de-DE')} Mails` : 'Alle Mails'} im Papierkorb werden <b>für immer gelöscht</b>. Das lässt sich nicht rückgängig machen. Mails mit Stern bleiben.`, 'Endgültig löschen')))
            return;
        const k = $('#pf-trashweg', this.wurzel);
        k.disabled = true;
        const vorher = this.zeilen;
        this.zeilen = [];
        this.listeZeichnen();
        this.melde('Leere den Papierkorb …');
        try {
            const weg = await this.api.rufe('pfPapierkorbLeeren');
            this.listen.clear();
            this.melde(weg ? `${weg.toLocaleString('de-DE')} ${weg === 1 ? 'Mail' : 'Mails'} endgültig gelöscht.` : 'Der Papierkorb war schon leer.');
            void this.ordnerLaden();
        }
        catch (e) {
            this.zeilen = vorher;
            this.listeZeichnen();
            this.melde(`Nicht geleert: ${e.message}`);
        }
        finally {
            k.disabled = false;
        }
    }
    async alleGelesen() {
        const o = this.ordner.find((x) => x.id === this.aktiv);
        const k = $('#pf-gelesen', this.wurzel);
        k.disabled = true;
        // sofort sichtbar – bei einem Fehler wird es wieder zurückgedreht
        const warUngelesen = this.zeilen.filter((z) => z.ungelesen);
        for (const z of this.zeilen)
            z.ungelesen = false;
        this.wurzel.querySelectorAll('.pf-zeile.neu').forEach((e) => e.classList.remove('neu'));
        if (o) {
            o.ungelesen = 0;
            this.wurzel.querySelector(`button[data-ordner="${CSS.escape(o.id)}"] b`)?.remove();
        }
        try {
            const n = await this.api.rufe('pfAlleGelesen', this.aktiv);
            this.melde(n ? `${n.toLocaleString('de-DE')} Mails als gelesen markiert.` : 'Hier war schon alles gelesen.', n ? async () => { await this.api.rufe('pfAlleGelesenZurueck'); this.listen.clear(); void this.laden(); void this.ordnerLaden(); this.melde('Wieder ungelesen.'); } : undefined);
        }
        catch (e) {
            for (const z of warUngelesen)
                z.ungelesen = true;
            this.listeZeichnen();
            this.melde(`Hat nicht geklappt: ${e.message}`);
            void this.laden();
        }
        finally {
            k.disabled = false;
            this.listen.clear();
            void this.ordnerLaden();
        }
    }
    /** Auswahl im eigenen Dialog (mehrere Knöpfe). Abbrechen/Esc = null. */
    wahl(titel, text, knoepfe) {
        const d = $('#dialog');
        d.innerHTML = `<h2 id="dialog-titel">${titel}</h2><p>${text}</p><div class="zeile" data-stil="margin-top:18px">${knoepfe.map(([w, t, art]) => `<button class="knopf ${art}" data-wahl="${w}">${t}</button>`).join('')}</div>`;
        if (!d.open)
            d.showModal();
        return new Promise((fertig) => {
            const zu = (w) => { if (d.open)
                d.close(); fertig(w); };
            d.querySelectorAll('[data-wahl]').forEach((b) => b.addEventListener('click', () => zu(b.dataset.wahl)));
            d.addEventListener('cancel', () => zu(null), { once: true });
        });
    }
    /** Bestätigen im eigenen Dialog. */
    frage(titel, text, ja) {
        const d = $('#dialog');
        d.innerHTML = `<h2 id="dialog-titel">${titel}</h2><p>${text}</p><div class="zeile" data-stil="margin-top:18px"><button class="knopf voll" data-ja>${ja}</button><button class="knopf" data-nein>Abbrechen</button></div>`;
        if (!d.open)
            d.showModal();
        return new Promise((fertig) => {
            const zu = (w) => { if (d.open)
                d.close(); fertig(w); };
            d.querySelector('[data-ja]').addEventListener('click', () => zu(true));
            d.querySelector('[data-nein]').addEventListener('click', () => zu(false));
            d.addEventListener('cancel', () => zu(false), { once: true });
        });
    }
    async mehrereLoeschen() {
        const ids = [...this.gewaehlt];
        if (!ids.length)
            return;
        const d = $('#dialog');
        d.innerHTML = '<h2 id="dialog-titel">Ordner löschen?</h2><p>Ich zähle die Mails …</p>';
        if (!d.open)
            d.showModal();
        // Esc während des Zählens bricht ab
        let abgebrochen = false;
        const abbruch = () => { abgebrochen = true; };
        d.addEventListener('cancel', abbruch, { once: true });
        let summe = 0, stern = 0;
        const namen = [];
        for (const id of ids) {
            if (abgebrochen)
                break;
            try {
                const i = await this.api.rufe('pfOrdnerInhalt', id);
                summe += Math.max(0, i.gesamt - i.stern);
                stern += i.stern;
                namen.push(i.name);
            }
            catch {
                namen.push(this.ordner.find((o) => o.id === id)?.name ?? id);
            } // Zählen klappt nicht – Löschen versucht es trotzdem
        }
        d.removeEventListener('cancel', abbruch);
        if (abgebrochen) {
            if (d.open)
                d.close();
            return;
        }
        d.innerHTML = `<h2 id="dialog-titel">${ids.length} Ordner löschen?</h2>
      <p class="pf-namen">${namen.map((n) => `<span>${h(n)}</span>`).join('')}</p>
      <p><b>${summe.toLocaleString('de-DE')} Mails</b> kommen in den <b>Papierkorb</b> und die Ordner verschwinden. Gmail löscht den Papierkorb erst nach 30 Tagen – bis dahin holst du alles mit einem Klick zurück.${stern ? ` <b>${stern} Mails mit Stern</b> bleiben erhalten.` : ''}</p>
      <div class="zeile" data-stil="margin-top:18px"><button class="knopf gefahr" data-ja>${ids.length} Ordner und ${summe.toLocaleString('de-DE')} Mails löschen</button><button class="knopf" data-nein>Abbrechen</button></div>`;
        const ok = await new Promise((fertig) => {
            d.querySelector('[data-ja]').addEventListener('click', () => fertig(true));
            d.querySelector('[data-nein]').addEventListener('click', () => fertig(false));
            d.addEventListener('cancel', () => fertig(false), { once: true });
        });
        if (!ok) {
            d.close();
            return;
        }
        d.innerHTML = `<h2 id="dialog-titel">Lösche ${ids.length} Ordner …</h2><p class="alt-status" id="ol-stand">Ordner 1 von ${ids.length}</p><div class="fortschritt"><i id="ol-balken"></i></div>`;
        window.__ordnerLoeschen = (s) => {
            const t = d.querySelector('#ol-stand');
            if (t)
                t.textContent = `Ordner ${s.ordner ?? 1} von ${s.ordnerGesamt ?? 1} · ${s.erledigt.toLocaleString('de-DE')} von ${s.gesamt.toLocaleString('de-DE')} Mails`;
            const b = d.querySelector('#ol-balken');
            if (b)
                b.style.width = `${Math.round((((s.ordner ?? 1) - 1) + s.erledigt / Math.max(1, s.gesamt)) / Math.max(1, s.ordnerGesamt ?? 1) * 100)}%`;
        };
        try {
            const r = await this.api.rufe('pfOrdnerMehrLoeschen', ids);
            d.close();
            const mb = r.bytes ? ` · ${r.bytes >= 1e9 ? `${(r.bytes / 1e9).toLocaleString('de-DE', { maximumFractionDigits: 1 })} GB` : `${Math.max(1, Math.round(r.bytes / 1e6)).toLocaleString('de-DE')} MB`} frei` : '';
            this.melde(`${r.ordner} Ordner gelöscht – ${r.papierkorb.toLocaleString('de-DE')} Mails im Papierkorb${mb}.${r.fehler ? ` ${r.fehler} Ordner gingen NICHT (${/quota|rate/i.test(r.grund ?? '') ? 'Google bremst' : r.grund}) – sie sind noch da.` : ''}`, async () => {
                const n = await this.api.rufe('pfOrdnerZurueck');
                this.melde(`${n.toLocaleString('de-DE')} Mails und die Ordner sind zurück.`);
                void this.ordnerLaden();
            });
            if (ids.includes(this.aktiv))
                this.ordnerWaehlen('INBOX');
            this.gewaehlt.clear();
            this.wahlModus = false;
            void this.ordnerLaden();
        }
        catch (e) {
            d.close();
            this.melde(e.message);
            void this.ordnerLaden();
        }
        finally {
            window.__ordnerLoeschen = null;
        }
    }
    /** Ordner samt Inhalt löschen – mit klarer Rückfrage, Fortschritt und Rückgängig. */
    async ordnerLoeschen(id) {
        const d = $('#dialog');
        d.innerHTML = '<h2 id="dialog-titel">Ordner löschen?</h2><p>Ich zähle die Mails …</p>';
        if (!d.open)
            d.showModal();
        let info;
        // Esc während des Zählens bricht ab
        let abgebrochen = false;
        const abbruch = () => { abgebrochen = true; };
        d.addEventListener('cancel', abbruch, { once: true });
        try {
            info = await this.api.rufe('pfOrdnerInhalt', id);
        }
        catch (e) {
            d.removeEventListener('cancel', abbruch);
            if (d.open)
                d.close();
            if (!abgebrochen)
                this.melde(e.message);
            return;
        }
        d.removeEventListener('cancel', abbruch);
        if (abgebrochen) {
            if (d.open)
                d.close();
            return;
        }
        const weg = Math.max(0, info.gesamt - info.stern);
        d.innerHTML = `<h2 id="dialog-titel">Ordner „${h(info.name)}“ löschen?</h2>
      <p><b>${weg.toLocaleString('de-DE')} ${weg === 1 ? 'Mail' : 'Mails'}</b> ${weg === 1 ? 'kommt' : 'kommen'} in den <b>Papierkorb</b> und der Ordner verschwindet. Gmail löscht den Papierkorb erst nach 30 Tagen – bis dahin holst du alles mit einem Klick zurück.${info.stern ? ` <b>${info.stern} ${info.stern === 1 ? 'Mail' : 'Mails'} mit Stern</b> ${info.stern === 1 ? 'bleibt' : 'bleiben'} erhalten.` : ''}</p>
      <div class="zeile" data-stil="margin-top:18px"><button class="knopf gefahr" data-ja>Ordner und ${weg.toLocaleString('de-DE')} ${weg === 1 ? 'Mail' : 'Mails'} löschen</button><button class="knopf" data-nein>Abbrechen</button></div>`;
        const ok = await new Promise((fertig) => {
            d.querySelector('[data-ja]').addEventListener('click', () => fertig(true));
            d.querySelector('[data-nein]').addEventListener('click', () => fertig(false));
            d.addEventListener('cancel', () => fertig(false), { once: true });
        });
        if (!ok) {
            d.close();
            return;
        }
        d.innerHTML = `<h2 id="dialog-titel">Lösche „${h(info.name)}“ …</h2><p class="alt-status" id="ol-stand">0 von ${weg.toLocaleString('de-DE')}</p><div class="fortschritt"><i id="ol-balken"></i></div>`;
        window.__ordnerLoeschen = (s) => {
            const t = d.querySelector('#ol-stand');
            if (t)
                t.textContent = `${s.erledigt.toLocaleString('de-DE')} von ${s.gesamt.toLocaleString('de-DE')}`;
            const b = d.querySelector('#ol-balken');
            if (b)
                b.style.width = `${Math.round((s.erledigt / Math.max(1, s.gesamt)) * 100)}%`;
        };
        try {
            const r = await this.api.rufe('pfOrdnerLoeschen', id);
            d.close();
            const mb = r.bytes ? ` · ${r.bytes >= 1e9 ? `${(r.bytes / 1e9).toLocaleString('de-DE', { maximumFractionDigits: 1 })} GB` : `${Math.max(1, Math.round(r.bytes / 1e6)).toLocaleString('de-DE')} MB`} frei` : '';
            this.melde(`Ordner „${r.name}“ gelöscht – ${r.papierkorb.toLocaleString('de-DE')} Mails im Papierkorb${mb}.`, async () => {
                const n = await this.api.rufe('pfOrdnerZurueck');
                this.melde(`${n.toLocaleString('de-DE')} Mails und der Ordner sind zurück.`);
                void this.ordnerLaden();
            });
            if (this.aktiv === id)
                this.ordnerWaehlen('INBOX');
            setTimeout(() => void this.ordnerLaden(), 120);
        }
        catch (e) {
            d.close();
            this.melde(e.message);
        }
        finally {
            window.__ordnerLoeschen = null;
        }
    }
    /** Papierkorb-Knopf direkt in der Liste. */
    /** Aus Papierkorb/Spam mit einem Klick zurück in den Posteingang (mit Rückgängig). */
    async zurueckInPosteingang(id) {
        this.weg(id, this.ordnerKnopf('INBOX'));
        this.melde('Zurück im Posteingang.');
        try {
            await this.api.rufe('pfAktion', [id], 'posteingang');
            this.melde('Zurück im Posteingang.', this.zurueckHolen);
            void this.ordnerLaden();
        }
        catch (e) {
            this.melde(`Hat nicht geklappt: ${e.message}`);
            void this.laden();
        }
    }
    async wegwerfen(id) {
        this.weg(id, 'zerfall');
        this.melde('In den Papierkorb gelegt.');
        try {
            await this.api.rufe('pfAktion', [id], 'papierkorb');
            this.melde('In den Papierkorb gelegt.', this.zurueckHolen);
            void this.ordnerLaden();
        }
        catch (e) {
            this.melde(`Hat nicht geklappt: ${e.message}`);
            void this.laden();
        }
    }
    /** Mail per Ziehen in einen Ordner legen (auch Posteingang, Papierkorb, Spam, Alle Mails = Archiv). */
    async ablegen(id, ziel) {
        const name = this.ordner.find((o) => o.id === ziel)?.name ?? 'Ordner';
        const aktion = ziel === 'TRASH' ? 'papierkorb' : ziel === 'INBOX' ? 'posteingang' : ziel === 'ALLE' ? 'archiv' : ziel === 'STARRED' ? 'stern' : { ordner: ziel };
        if (ziel !== 'STARRED')
            this.weg(id, this.ordnerKnopf(ziel));
        const text = ziel === 'STARRED' ? 'Stern gesetzt.' : `Verschoben nach „${name}“.`;
        this.melde(text);
        try {
            await this.api.rufe('pfAktion', [id], aktion);
            this.melde(text, this.zurueckHolen);
            if (ziel === 'STARRED')
                void this.laden();
            void this.ordnerLaden();
        }
        catch (e) {
            this.melde(`Hat nicht geklappt: ${e.message}`);
            void this.laden();
        }
    }
    /** Mail aus der Liste nehmen und die nächste öffnen. */
    ordnerKnopf(id) { return this.wurzel.querySelector(`.pf-ordner button[data-ordner="${CSS.escape(id)}"]`); }
    /** Mail aus der Liste nehmen (mit Lichtwerk: 'zerfall' = löschen, Element = fliegt als Lichtstrahl dorthin) und die nächste öffnen. */
    weg(id, effekt = null) {
        const i = this.zeilen.findIndex((z) => z.id === id);
        const zeile = this.wurzel.querySelector(`.pf-zeile[data-id="${CSS.escape(id)}"]`);
        const li = zeile?.closest('li');
        // Löschen ohne Animation (Funken/Zerfall ließen das Programm auf schwachen PCs hängen) – Verschieben behält den kurzen Lichtstrahl
        if (effekt && effekt !== 'zerfall')
            strahl(li, effekt, farbeZeile(zeile));
        this.zeilen = this.zeilen.filter((z) => z.id !== id);
        for (const l of this.listen.values())
            l.zeilen = l.zeilen.filter((z) => z.id !== id);
        if (effekt === 'zerfall')
            this.listeZeichnen();
        else
            nachruecken($('#pf-zeilen', this.wurzel), 'li', (el) => el.querySelector('.pf-zeile')?.dataset.id ?? (el.classList.contains('pf-gruppe') ? `g:${el.textContent}` : undefined), () => this.listeZeichnen());
        const naechste = this.zeilen[Math.min(i, this.zeilen.length - 1)];
        if (naechste && $('.pf', this.wurzel).dataset.offen === 'ja' && matchMedia('(min-width: 1100px)').matches)
            void this.oeffnen(naechste.id);
        else {
            $('#pf-lesen', this.wurzel).innerHTML = '<div class="pf-leer"><b>Erledigt.</b><span>Wähl die nächste Mail aus.</span></div>';
            $('.pf', this.wurzel).dataset.offen = 'nein';
        }
    }
    verschieben(ids) {
        const d = $('#dialog');
        const eigene = this.ordner.filter((o) => o.art === 'firma' || o.art === 'eigen' || o.art === 'sorte');
        d.innerHTML = `<h2 id="dialog-titel">In welchen Ordner?</h2>
      <ul class="pf-ordnerwahl">${eigene.map((o) => `<li><button class="knopf" data-ziel="${h(o.id)}">${h(o.name)}</button></li>`).join('') || '<li>Noch keine eigenen Ordner.</li>'}</ul>
      <form class="zeile" id="pf-neuer-ordner"><label class="feld"><span class="etikett">Neuer Ordner</span><input name="name" required placeholder="z. B. Werkstatt"></label><button class="knopf voll">Anlegen und verschieben</button></form>
      <div class="zeile" data-stil="margin-top:16px"><button class="knopf" value="nein" data-schliessen>Abbrechen</button></div>`;
        const fertig = async (ziel) => {
            d.close();
            ids.forEach((i) => this.weg(i, this.ordnerKnopf(ziel)));
            try {
                await this.api.rufe('pfAktion', ids, { ordner: ziel });
            }
            catch (e) {
                this.melde(`Hat nicht geklappt: ${e.message}`);
                void this.laden();
                return;
            }
            this.melde(`Verschoben nach „${this.ordner.find((o) => o.id === ziel)?.name ?? 'neuer Ordner'}“.`, this.zurueckHolen);
        };
        d.querySelectorAll('[data-ziel]').forEach((b) => b.addEventListener('click', () => void fertig(b.dataset.ziel)));
        d.querySelector('[data-schliessen]').addEventListener('click', () => d.close());
        d.querySelector('#pf-neuer-ordner').addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = String(new FormData(e.target).get('name'));
            try {
                const id = await this.api.rufe('pfOrdnerAnlegen', name);
                await this.ordnerLaden();
                await fertig(id);
            }
            catch (err) {
                this.melde(err.message);
            }
        });
        d.showModal();
    }
    /** Geführte Einrichtung für große Dateien (Google Drive) – mit Live-Prüfung. true = fertig eingerichtet. */
    driveAssistent(start) {
        const d = document.querySelector('#dialog');
        return new Promise((fertig) => {
            const zeichnen = (st) => {
                const schritt = st.ok ? 3 : st.schritt ?? 1;
                const zeile = (n, titel, text, knopf) => `<li class="${schritt > n ? 'erledigt' : schritt === n ? 'jetzt' : ''}">
          <b>${schritt > n ? '✓' : n}</b><div><strong>${titel}</strong><p>${text}</p>${schritt === n ? knopf : ''}</div></li>`;
                d.innerHTML = `<h2 id="dialog-titel">Große Dateien einrichten</h2>
          <p>Gmail nimmt pro Mail höchstens 25 MB an. Größere Dateien lege ich in dein Google Drive und schicke einen Download-Link – wie Gmail und Outlook es auch machen. Einmalig zwei Schritte:</p>
          <ol class="assistent">
            ${zeile(1, 'Drive bei Google einschalten', 'Öffnet die richtige Seite. Dort oben dein Projekt wählen und auf <b>Aktivieren</b> drücken.', '<button class="knopf voll" data-a="link">Seite öffnen</button> <button class="knopf" data-a="pruefen">Erledigt – prüfen</button>')}
            ${zeile(2, 'Einmal neu anmelden', 'Der Browser öffnet sich. Dort <b>alle Haken</b> setzen – ich sehe dann nur Dateien, die ich selbst hochlade.', '<button class="knopf voll" data-a="login">Neu anmelden</button>')}
          </ol>
          ${st.grund && !st.ok ? `<p class="assistent-hinweis">${h(st.grund)}</p>` : ''}
          ${st.ok ? '<p class="assistent-ok">Alles bereit. Große Dateien gehen ab jetzt als Download-Link.</p>' : ''}
          <div class="zeile" data-stil="margin-top:18px"><button class="knopf ${st.ok ? 'voll' : ''}" data-a="${st.ok ? 'weiter' : 'abbrechen'}">${st.ok ? 'Jetzt senden' : 'Abbrechen'}</button></div>`;
                const a = (n) => d.querySelector(`[data-a="${n}"]`);
                a('link')?.addEventListener('click', () => { window.open('https://console.cloud.google.com/apis/library/drive.googleapis.com', '_blank'); });
                a('pruefen')?.addEventListener('click', async () => {
                    let t;
                    try {
                        t = await this.api.rufe('driveTest');
                    }
                    catch (e) {
                        zeichnen({ ...st, grund: `Prüfen hat nicht geklappt: ${e.message}` });
                        return;
                    }
                    zeichnen(t.ok ? t : { ...t, schritt: t.schritt === 1 ? 1 : 2, grund: t.schritt === 2 ? '' : t.grund });
                });
                a('login')?.addEventListener('click', async () => {
                    try {
                        await this.api.rufe('anmelden');
                        zeichnen(await this.api.rufe('driveTest'));
                    }
                    catch (e) {
                        zeichnen({ schritt: 2, grund: e.message });
                    }
                });
                a('abbrechen')?.addEventListener('click', () => { d.close(); fertig(false); });
                a('weiter')?.addEventListener('click', () => { d.close(); fertig(true); });
            };
            zeichnen(start);
            d.addEventListener('cancel', () => fertig(false), { once: true });
            if (!d.open)
                d.showModal();
        });
    }
    /** Schreibfenster (neu, Antwort, Weiterleitung): Vollbild mit Tinten-Hintergrund und Live-Vorschau. */
    schreiben(v) {
        document.querySelector('.tm-schreiben')?.remove();
        const el = document.createElement('section');
        el.className = 'tm-schreiben';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.setAttribute('aria-label', 'Mail schreiben');
        let anhaenge = [];
        // Weiterleiten: Anhänge der Ursprungsmail gehen mit (einzeln entfernbar); geladen werden sie erst beim Senden
        const mailAnh = [...(v.mailAnhaenge ?? [])];
        // Antwort/Weiterleitung: im Feld steht nur der eigene Text – die Ursprungsmail kommt unter Gruß und Signatur
        const { eigen: eigenText, zitat } = trenneZitat(v.text ?? '');
        const d = new Date(), zw = (n) => String(n).padStart(2, '0');
        const SPEK = '<span class="tm-zeichen" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
        // Geschrieben wird direkt in der gestalteten Mail – genau so, wie sie beim Empfänger ankommt
        el.innerHTML = `
      <header class="tm-leiste">
        <label class="tm-an"><span>An</span><input name="an" value="${h((v.an ?? []).join(', '))}" placeholder="name@beispiel.de" autocomplete="off"></label>
        <label class="tm-an tm-cc"><span>Cc</span><input name="cc" value="${h((v.cc ?? []).join(', '))}" autocomplete="off"></label>
        <button class="einklappen" data-x aria-label="Schließen" title="Schließen (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </header>
      <div class="tm-flaeche">
        <article class="tm-brief" aria-label="Deine Mail – so kommt sie an">
          <img class="tm-b-held tm-design" id="tm-kopfbild" src="post/nachtsee.jpg" alt="" width="600" height="300">
          <label class="tm-b-titelfeld"><span class="unsichtbar">Betreff</span><textarea name="betreff" class="tm-b-titel" rows="1" placeholder="Betreff">${h(v.betreff ?? '')}</textarea></label>
          <label class="tm-b-textfeld"><span class="unsichtbar">Text</span><textarea name="text" class="tm-b-text" placeholder="Schreib einfach los …">${h(eigenText)}</textarea></label>
          <p class="tm-b-gruss" id="tm-gruss">Mit freundlichen Grüßen<br><span id="tm-gruss-name"></span></p>
          <ul class="tm-anhaenge" id="tm-anh"></ul>
          <img class="tm-b-logo tm-design" id="tm-sigbild" src="post/kontakt.jpg" alt="Kontakt" width="600" height="150">
          <div class="tm-b-sig">
            <img class="tm-sig-karte" id="tm-karte" alt="" width="600" height="100">
            <div class="tm-sig-knoepfe"><img id="tm-ico-anruf" alt="Anrufen" width="270" height="75"><img id="tm-ico-wa" alt="WhatsApp" width="270" height="75"></div>
            <div class="tm-sig-fuss"><small>Gesendet mit Tiry&#8217;s Mails</small>${SPEK}</div>
          </div>
          <div class="tm-sig-hinweis" id="tm-sig-hinweis">
            <p id="tm-sig-text">Deine Signatur hängt an jeder Mail. Hier ändern – wird sofort gespeichert.</p>
            <div class="tm-sig-felder">
              <label class="breit">Name<input data-sig="name" placeholder="Vor- und Nachname"></label>
              <label class="breit">Straße<input data-sig="strasse" placeholder="Straße und Hausnummer"></label>
              <label>PLZ<input data-sig="plz" placeholder="PLZ" inputmode="numeric"></label>
              <label>Ort<input data-sig="ort" placeholder="Wohnort"></label>
              <label class="breit">Handy – gilt für Anrufen und WhatsApp<input data-sig="mobil" placeholder="Handynummer" inputmode="tel"></label>
            </div>
          </div>
          ${zitat ? `<section class="tm-b-zitat" aria-label="Ursprüngliche Mail">${zitatVorschau(zitat)}</section>` : ''}
          <div class="tm-b-spektrum tm-design"><i></i><i></i><i></i><i></i><i></i></div>
        </article>
      </div>
      <footer class="tm-aktionen">
        <button class="knopf voll gross" data-senden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-3-7z"/></svg>Senden</button>
        <button class="knopf" data-test title="Schickt dir genau diese Mail, damit du siehst, wie sie ankommt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v10H4zM4 8l8 6 8-6"/><path d="M17 3l2 2-2 2"/></svg>Test an mich</button>
        <button class="knopf" data-anhang><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12l6-6a3 3 0 014 4l-8 8a5 5 0 01-7-7l7-7"/></svg>Dateien</button>
        <label class="tm-gestaltet"><button class="schalter" role="switch" aria-checked="true" data-gestaltet aria-label="Gestaltete Mail"></button><span>Gestaltet</span></label>
        <span class="tm-status" id="tm-status" role="status"></span>
        <span class="tm-entwurf" id="tm-entwurf" aria-live="polite"></span>
        <button class="knopf leise" data-verwerfen>Verwerfen</button>
      </footer>`;
        document.body.append(el);
        const feld = (n) => el.querySelector(`[name="${n}"]`);
        const text = feld('text');
        const betreff = feld('betreff');
        let gestaltet = true;
        const vorschau = () => { };
        // Felder wachsen mit dem Text (kein Kasten mit Scrollbalken – es soll aussehen wie die fertige Mail)
        const wachsen = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; };
        for (const t of [betreff, text]) {
            wachsen(t);
            t.addEventListener('input', () => wachsen(t));
        }
        // Gruß wie in der Mail: fällt weg, wenn am Ende schon selbst gegrüßt wird
        const grussPruefen = () => { el.querySelector('#tm-gruss').hidden = schonGegruesst(text.value); };
        text.addEventListener('input', grussPruefen);
        grussPruefen();
        betreff.addEventListener('keydown', (e) => { if (e.key === 'Enter') {
            e.preventDefault();
            text.focus();
        } });
        // Signatur: steht in der Mail, direkt änderbar, wird gespeichert
        const sigFelder = [...el.querySelectorAll('[data-sig]')];
        void this.api.rufe('zustand').then((z) => {
            const s = z?.einstellungen?.signatur ?? {};
            for (const f of sigFelder)
                f.value = s[f.dataset.sig] ?? '';
            kopfNachziehen();
            el.classList.toggle('sig-leer', !sigFelder.some((f) => f.value.trim()));
        }).catch(() => { });
        // Persönliche Bilder (Kopfbild mit Name/Ort/Datum, Name als Leuchtschrift) live erzeugen – genau so gehen sie raus
        let persoenlich = null;
        let bildStand = '';
        let bt;
        const kopfNachziehen = () => {
            const wert = (k) => sigFelder.find((f) => f.dataset.sig === k)?.value.trim() ?? '';
            el.querySelector('#tm-gruss-name').textContent = wert('name') || 'Tiry';
            // nur Name und Ort ändern die Bilder – Adresse/Nummer nicht; erst rechnen, wenn das Fenster ruht
            const neu = ['name', 'ort', 'strasse', 'plz', 'mobil'].map(wert).join('|');
            if (neu === bildStand)
                return;
            bildStand = neu;
            clearTimeout(bt);
            bt = setTimeout(() => (window.requestIdleCallback ?? setTimeout)(async () => {
                try {
                    persoenlich = await mailBilder('', { name: wert('name'), ort: wert('ort'), strasse: wert('strasse'), plz: wert('plz'), mobil: wert('mobil'), datum: new Date() });
                    el.querySelector('#tm-karte').src = persoenlich.karte;
                    el.querySelector('#tm-kopfbild').src = persoenlich.kopf;
                    el.querySelector('#tm-ico-anruf').src = persoenlich.anruf;
                    el.querySelector('#tm-ico-wa').src = persoenlich.whatsapp;
                }
                catch { /* feste Bilder bleiben */ }
            }), 400);
        };
        kopfNachziehen();
        let st;
        for (const f of sigFelder)
            f.addEventListener('input', () => kopfNachziehen());
        for (const f of sigFelder)
            f.addEventListener('input', () => {
                clearTimeout(st);
                st = setTimeout(async () => {
                    const signatur = Object.fromEntries(sigFelder.map((x) => [x.dataset.sig, x.value.trim()]));
                    try {
                        await this.api.rufe('speichereEinstellungen', { signatur });
                        el.querySelector('#tm-sig-text').textContent = '✓ Signatur gespeichert – hängt ab jetzt an jeder Mail.';
                    }
                    catch (e) {
                        this.melde(e.message);
                    }
                    el.classList.toggle('sig-leer', !sigFelder.some((x) => x.value.trim()));
                }, 500);
            });
        const schliessen = () => { clearTimeout(et); el.remove(); document.removeEventListener('keydown', esc); };
        const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
            e.preventDefault();
            setTimeout(() => void zumachen(), 0);
        } };
        // ---------------- Entwurf: automatisch in Gmail speichern ----------------
        let entwurfId = v.entwurfId ?? null;
        let gesendet = false, sendet = false, geaendert = false, et;
        let entwurfLauf = null; // gerade laufendes Speichern – beim Senden abwarten
        const entwurfInfo = el.querySelector('#tm-entwurf');
        const felderJetzt = () => {
            const liste = (s) => s.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
            return { an: liste(feld('an').value), cc: liste(feld('cc').value), betreff: feld('betreff').value, text: mitZitat(text.value, zitat), threadId: v.threadId, inReplyTo: v.inReplyTo, references: v.references };
        };
        const hatInhalt = () => { const f = felderJetzt(); return !!(f.an.length || f.cc.length || f.betreff.trim() || f.text.trim()); };
        const entwurfSpeichern = async () => {
            clearTimeout(et);
            while (entwurfLauf)
                await entwurfLauf; // nie zwei gleichzeitig – sonst entstehen zwei Entwürfe
            if (gesendet || sendet || !hatInhalt())
                return;
            entwurfInfo.textContent = 'Entwurf wird gespeichert …';
            const lauf = (async () => {
                try {
                    entwurfId = await this.api.rufe('pfEntwurf', { ...felderJetzt(), entwurfId });
                    geaendert = false;
                    const z = new Date();
                    entwurfInfo.textContent = `Entwurf gespeichert · ${String(z.getHours()).padStart(2, '0')}:${String(z.getMinutes()).padStart(2, '0')}`;
                }
                catch {
                    entwurfInfo.textContent = 'Entwurf konnte gerade nicht gespeichert werden';
                }
            })();
            entwurfLauf = lauf;
            try {
                await lauf;
            }
            finally {
                if (entwurfLauf === lauf)
                    entwurfLauf = null;
            }
        };
        for (const n of ['an', 'cc', 'betreff', 'text'])
            feld(n).addEventListener('input', () => { geaendert = true; clearTimeout(et); et = setTimeout(() => void entwurfSpeichern(), 2500); });
        if (entwurfId)
            entwurfInfo.textContent = 'Entwurf geöffnet';
        /** Schließen (×, Esc): mit Inhalt fragen – behalten oder verwerfen. */
        const zumachen = async () => {
            if (gesendet || !hatInhalt()) {
                if (entwurfId && !hatInhalt())
                    void this.api.rufe('pfEntwurfLoeschen', entwurfId).catch(() => { });
                schliessen();
                return;
            }
            const w = await this.wahl('Als Entwurf behalten?', 'Du findest ihn links unter „Entwürfe“ – auch am Handy und in Gmail.', [['behalten', 'Als Entwurf behalten', 'voll'], ['weg', 'Verwerfen', 'gefahr'], ['zurueck', 'Weiterschreiben', '']]);
            if (w === 'behalten') {
                if (geaendert || !entwurfId)
                    await entwurfSpeichern();
                schliessen();
                this.melde('Als Entwurf gespeichert – du findest ihn unter „Entwürfe“.');
                if (this.aktiv === 'DRAFT')
                    void this.laden();
            }
            else if (w === 'weg') {
                if (entwurfId)
                    await this.api.rufe('pfEntwurfLoeschen', entwurfId).catch(() => { });
                schliessen();
                if (this.aktiv === 'DRAFT')
                    void this.laden();
            }
            else
                text.focus(); // Weiterschreiben: Fokus zurück in den Text
        };
        document.addEventListener('keydown', esc);
        el.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => void zumachen()));
        el.querySelector('[data-verwerfen]').addEventListener('click', async () => {
            if (hatInhalt() && !(await this.frage('Mail verwerfen?', entwurfId ? 'Die Mail und ihr Entwurf werden gelöscht.' : 'Was du geschrieben hast, geht verloren.', 'Ja, verwerfen')))
                return;
            if (entwurfId)
                await this.api.rufe('pfEntwurfLoeschen', entwurfId).catch(() => { });
            schliessen();
            if (this.aktiv === 'DRAFT')
                void this.laden();
        });
        (v.an?.length ? text : feld('an')).focus();
        if (v.an?.length)
            text.setSelectionRange(0, 0);
        el.querySelector('[data-gestaltet]').addEventListener('click', (ev) => {
            gestaltet = !gestaltet;
            ev.currentTarget.setAttribute('aria-checked', String(gestaltet));
            el.classList.toggle('schlicht', !gestaltet);
        });
        // Anhänge: Größe zeigen, große Dateien gehen als Download-Link über Google Drive
        const GRENZE = 18 * 1024 * 1024;
        const mb = (n) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
        const anhZeichnen = () => {
            let summe = 0;
            for (const a of [...anhaenge].sort((x, y) => x.groesse - y.groesse)) {
                a.gross = summe + a.groesse > GRENZE;
                if (!a.gross)
                    summe += a.groesse;
            }
            el.querySelector('#tm-anh').innerHTML = anhaenge.map((a, i) => `<li class="${a.gross ? 'gross' : ''}"><span>${h(a.name)}</span><small>${mb(a.groesse)}${a.gross ? ' · als Download-Link (Google Drive)' : ''}</small>
        <button class="einklappen" data-weg="${i}" aria-label="${h(a.name)} entfernen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`).join('')
                + mailAnh.map((a, i) => `<li><span>${h(a.name)}</span><small>${mb(a.groesse)}</small>
        <button class="einklappen" data-weg-mail="${i}" aria-label="${h(a.name)} entfernen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`).join('');
            el.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', () => { anhaenge.splice(Number(b.dataset.weg), 1); anhZeichnen(); vorschau(); }));
            el.querySelectorAll('[data-weg-mail]').forEach((b) => b.addEventListener('click', () => { mailAnh.splice(Number(b.dataset.wegMail), 1); anhZeichnen(); }));
        };
        if (mailAnh.length)
            anhZeichnen();
        el.querySelector('[data-anhang]').addEventListener('click', async () => {
            try {
                anhaenge = [...anhaenge, ...(await this.api.rufe('pfAnhangWaehlen'))];
                anhZeichnen();
                vorschau();
            }
            catch (e) {
                this.melde(e.message);
            }
        });
        // Dateien auch per Ziehen & Ablegen? Nur über den Dialog – so bleiben die erlaubten Pfade unter Kontrolle.
        const status = el.querySelector('#tm-status');
        window.__sendeStatus = (t) => { status.textContent = t; };
        el.querySelector('[data-test]').addEventListener('click', async (ev) => {
            const b = ev.currentTarget;
            b.disabled = true;
            status.textContent = persoenlich ? 'Test wird hochgeladen …' : 'Bilder werden vorbereitet …';
            try {
                const an = await this.api.rufe('pfTestMail', { betreff: feld('betreff').value, text: mitZitat(text.value, zitat), anhaenge: anhaenge.filter((a) => !a.gross), gestaltet, persoenlich });
                status.textContent = `Test ist unterwegs an ${an} – schau gleich in deinen Posteingang.`;
            }
            catch (e) {
                status.textContent = '';
                this.melde(e.message);
            }
            finally {
                b.disabled = false;
            }
        });
        el.querySelector('[data-senden]').addEventListener('click', async (ev) => {
            const b = ev.currentTarget;
            clearTimeout(et); // kein Entwurf-Speichern mehr nebenher
            // Große Dateien brauchen Google Drive – fehlt das, führt ein Assistent Schritt für Schritt durch die Einrichtung
            if (anhaenge.some((a) => a.gross)) {
                let t;
                try {
                    t = await this.api.rufe('driveTest');
                }
                catch (e) {
                    this.melde(`Konnte Google Drive nicht prüfen: ${e.message}`);
                    return;
                }
                if (!t.ok && !(await this.driveAssistent(t)))
                    return;
            }
            b.disabled = true;
            status.textContent = 'Wird gesendet …';
            // laufendes Entwurf-Speichern abwarten, damit die Entwurfs-ID mitgeht und kein verwaister Entwurf bleibt
            sendet = true;
            clearTimeout(et);
            while (entwurfLauf)
                await entwurfLauf;
            const liste = (s) => s.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
            try {
                const r = await this.api.rufe('pfSenden', { an: liste(feld('an').value), cc: liste(feld('cc').value), betreff: feld('betreff').value, text: mitZitat(text.value, zitat),
                    threadId: v.threadId, inReplyTo: v.inReplyTo, references: v.references, anhaenge, mailAnhaenge: mailAnh, gestaltet, persoenlich, entwurfId });
                gesendet = true;
                schliessen();
                this.melde(r.links ? `Gesendet – ${r.links} große ${r.links === 1 ? 'Datei' : 'Dateien'} als Download-Link.` : 'Gesendet.');
                if (this.aktiv === 'SENT')
                    void this.laden();
            }
            catch (e) {
                sendet = false;
                this.melde(e.message);
                b.disabled = false;
                status.textContent = '';
            }
        });
    }
}
/** Sortenfarbe einer Zeile (Strich links). */
function farbeZeile(z) {
    const s = z?.querySelector('.strich');
    if (!s)
        return '#ecc98f';
    const c = getComputedStyle(s).borderColor || getComputedStyle(s).backgroundColor;
    const k = getComputedStyle(z).getPropertyValue('--k').trim();
    return k && !k.startsWith('var') ? k : (c && !c.includes('0, 0, 0, 0') ? c : '#ecc98f');
}
