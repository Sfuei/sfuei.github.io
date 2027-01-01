// La pagina /privacy/: si apre, si legge su telefono e PC, niente esce di lato, i link tornano alla presentazione e
// all'app, nessun segnaposto rimasto; dal piede di /mandi/ ci si arriva.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, vp] of [['tel', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['pc', { viewport: { width: 1440, height: 900 } }]]) {
    const ctx = await b.newContext({ ...vp, locale: 'it-IT' }); const p = await ctx.newPage(); const errs = [], rotti = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120))); p.on('response', r => { if (r.status() >= 400 && !/fonts\.g/.test(r.url())) rotti.push(r.status() + ' ' + r.url().slice(-50)); });
    const r = await p.goto(U + 'privacy/', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    const d = await p.evaluate(() => ({ titolo: document.title, h1: document.querySelector('h1')?.innerText.trim(), testo: document.body.innerText, largo: document.documentElement.scrollWidth <= innerWidth + 1, piccolo: [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12).length, link: [...document.querySelectorAll('a[href]')].map(a => a.href) }));
    ok(r.status() === 200 && /privacy/i.test(d.titolo) && !!d.h1, nome + ': la pagina si apre («' + d.titolo + '», «' + d.h1 + '»)');
    ok(d.largo && d.piccolo === 0, nome + ': niente esce di lato e nessun testo sotto i 12 px'); ok(!/EMAIL_DA_DECIDERE|mailto/i.test(d.testo + d.link.join(' ')), nome + ': nessun segnaposto né indirizzo finto');
    ok(/Google/.test(d.testo) && /Supabase/.test(d.testo) && /nome/.test(d.testo) && /email/.test(d.testo), nome + ': dice cosa arriva da Google e dove sta');
    ok(d.link.some(l => /\/mandi\/$/.test(l)), nome + ': c\'è il link alla presentazione'); await p.screenshot({ path: '/tmp/t/priv-' + nome + '.png', fullPage: nome === 'tel' });
    await p.click('a[href="../mandi/"]'); await p.waitForTimeout(1500); ok(/\/mandi\/$/.test(p.url()), nome + ': il link porta alla presentazione');
    const f = p.locator('footer.piede a[href="../privacy/"]'); ok(await f.count() === 1, nome + ': nel piede della presentazione c\'è «Privacy»'); await f.scrollIntoViewIfNeeded(); if (nome === 'tel') await p.screenshot({ path: '/tmp/t/priv-piede.png' }); await f.click(); await p.waitForTimeout(1200); ok(/\/privacy\/$/.test(p.url()), nome + ': e porta alla pagina privacy');
    ok(!errs.length && !rotti.length, nome + ': nessun errore né file mancante ' + errs.concat(rotti).join(' | ')); await ctx.close(); }
  await b.close();
})();
