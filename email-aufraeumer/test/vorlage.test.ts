import { describe, it, expect } from 'vitest';
import { vorlageHtml, KOPFBILD, LOGOBILD, signaturText, telLink } from '../src/core/vorlage';

describe('Mail-Vorlage für alle Mailprogramme', () => {
  const html = vorlageHtml({ betreff: 'Grüße <aus> Wörth', text: 'Hallo Mama,\n\nich komme am Sonntag. https://example.com\n\n> alte Mail\n> Zeile 2', vonName: 'Tiry',
    links: [{ name: 'Video.mp4', groesse: 300_000_000, link: 'https://drive.google.com/file/d/x/view' }], anhaenge: [{ name: 'Rechnung.pdf', groesse: 120_000 }] });
  it('nur Tabellen-Layout, keine Techniken, die Outlook/Gmail zerlegen', () => {
    expect(html).not.toMatch(/display:\s*(flex|grid)/i);
    expect(html).not.toMatch(/position:\s*(absolute|fixed)/i);
    const koerper = html.slice(html.indexOf('<body'));
    expect(koerper).not.toMatch(/linear-gradient|<script|url\(/i); // Verläufe nur als Zusatz im <style> (Apple Mail)
    expect(koerper.match(/<img /g)).toHaveLength(2); // genau zwei Bilder: Kopfbild und Tiry-Logo
    expect(koerper).toContain(KOPFBILD);
    expect(koerper).toContain(LOGOBILD);
    expect(html).toMatch(/<!--\[if mso\]>/);
    expect(html).toMatch(/role="presentation"/);
  });
  it('unter 102 KB (sonst kürzt Gmail)', () => expect(Buffer.byteLength(html)).toBeLessThan(102_000));
  it('Inhalt sicher maskiert, Links, Zitat, Dateien', () => {
    expect(html).toContain('Grüße &lt;aus&gt; Wörth');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('alte Mail<br>Zeile 2');
    expect(html).toContain('Video.mp4');
    expect(html).toContain('286,1 MB · zum Herunterladen');
    expect(html).toContain('Rechnung.pdf');
    expect(html).toContain('im Anhang');
  });
  it('Signatur: Daten unter dem Logo, Handy als Link, auch als Text', () => {
    const sig = { name: 'Max Muster', strasse: 'Beispielweg 1', plz: '12345', ort: 'Musterstadt', mobil: '0170 12 34 567' };
    const m = vorlageHtml({ betreff: 'x', text: 'y', vonName: 'Tiry', signatur: sig });
    expect(m).toContain('Max Muster'); expect(m).toContain('Beispielweg 1'); expect(m).toContain('12345 Musterstadt');
    expect(m).toContain('01701234567'); expect(m).toContain('href="tel:+491701234567"');
    expect(telLink('0170 1234567')).toBe('+491701234567');
    expect(signaturText(sig)).toBe('\n\n-- \nMax Muster\nBeispielweg 1\n12345 Musterstadt\nMobil: 01701234567');
    expect(signaturText({ name: '', strasse: '', plz: '', ort: '', mobil: '' })).toBe('');
  });
});
