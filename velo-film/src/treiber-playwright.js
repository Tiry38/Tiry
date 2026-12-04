'use strict';
// Entwicklungs-/Test-Treiber mit Playwright (die App nutzt treiber-electron.js).
module.exports = async function playwrightTreiber() {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  return {
    async neueSitzung() {
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, locale: 'de-DE' }); const p = await ctx.newPage();
      return {
        geheZu: url => p.goto(url, { waitUntil: 'networkidle', timeout: 90000 }),
        werte: code => p.evaluate(code),
        klickeText: async t => { const l = p.getByText(t, { exact: true }); if (await l.count()) await l.first().click({ timeout: 3000 }); },
        warte: ms => p.waitForTimeout(ms), url: () => p.url(), schliessen: () => ctx.close()
      };
    },
    ende: () => browser.close()
  };
};
