import { describe, it, expect, vi, afterEach } from 'vitest';
import { erzeugeWebGmail, textZuBase64url, AnmeldungAbgelaufen } from '../web/gmailWeb';

const antwort = (status: number, json: unknown) => new Response(JSON.stringify(json), { status, headers: { 'content-type': 'application/json' } });
afterEach(() => vi.unstubAllGlobals());

describe('Handy: Mail senden', { timeout: 30_000 }, () => {
  it('Upload scheitert mit „Failed to fetch“ (CORS bei Googles Fehlerantwort) → sendet über den normalen Weg', async () => {
    const aufrufe: Array<{ url: string; body: string }> = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      aufrufe.push({ url, body: String(init.body) });
      if (url.includes('/upload/')) throw new TypeError('Failed to fetch');
      return antwort(200, { id: 'm1' });
    }));
    const raw = 'Subject: Grüße\r\n\r\nHallo äöü €';
    await erzeugeWebGmail(() => 'tok').sendeMail(raw, 't1');
    expect(aufrufe).toHaveLength(2);
    expect(aufrufe[1].url).toBe('https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    const b = JSON.parse(aufrufe[1].body);
    expect(b.threadId).toBe('t1');
    expect(new TextDecoder().decode(Uint8Array.from(atob(b.raw.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))).toBe(raw);
  });

  it('abgelaufene Anmeldung wird erkannt statt „Failed to fetch“', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { if (url.includes('/upload/')) throw new TypeError('Failed to fetch'); return antwort(401, {}); }));
    await expect(erzeugeWebGmail(() => 'tok').sendeMail('x', undefined)).rejects.toBeInstanceOf(AnmeldungAbgelaufen);
  });

  it('echter Grund von Google wird angezeigt', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { if (url.includes('/upload/')) throw new TypeError('Failed to fetch'); return antwort(400, { error: { message: 'Invalid To header' } }); }));
    await expect(erzeugeWebGmail(() => 'tok').sendeMail('x', undefined)).rejects.toThrow('Invalid To header');
  });

  it('base64url ohne +, / und =', () => { expect(textZuBase64url('ÿÿÿ>>?')).not.toMatch(/[+/=]/); });
});
