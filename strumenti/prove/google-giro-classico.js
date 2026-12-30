// 30/12 · il giro classico è la strada principale: nel Profilo da ospite c'è il nostro «Entra con Google», lo script
// di Google non si scarica, il tocco porta a Supabase e da lì all'indirizzo di Google col nostro client e la callback
// giusta; un ritorno con errore (nel # oppure solo nella ?query) dà l'avviso e ripulisce l'indirizzo. Non entra davvero.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', PC = !!process.env.PC;
const VP = PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const ctx = await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage(); const gsi = [], giri = [], errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  await p.route('https://accounts.google.com/**', r => { const u = r.request().url(); if (/\/gsi\//.test(u)) gsi.push(u); else giri.push(u); return r.fulfill({ contentType: 'text/html', body: '<title>google finto</title>' }); });
  const apri = async u => { await p.goto(u, { waitUntil: 'load' }); await p.waitForTimeout(4500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); } };
  const toast = async () => (await p.locator('#toast').innerText().catch(() => '')).trim();
  try {
    await apri(U); await p.evaluate(() => SFCloud.nick('prova_classico')); await p.click('[data-v="me"]'); await p.waitForTimeout(7500);
    ok(await p.isVisible('#accIn') && !(await p.isVisible('#accG')), 'Profilo da ospite: c\'è il nostro «Entra con Google» («' + (await p.locator('#accIn').innerText().catch(() => '')).trim().replace(/\s+/g, ' ') + '»), nessun pulsante a finestrella');
    ok(gsi.length === 0, 'lo script di Google non viene scaricato (' + gsi.length + ')');
    await p.locator('#accIn').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/t/classico-' + (PC ? 'pc' : 'tel') + '.png' });
    await p.click('#accIn'); await p.waitForURL(/accounts\.google\.com/, { timeout: 15000 }).catch(() => {}); const g = giri.find(u => /o\/oauth2/.test(u)) || ''; const q = new URL(g || 'https://x/').searchParams;
    ok(/accounts\.google\.com\/o\/oauth2\/v2\/auth/.test(g), 'un tocco e si arriva all\'indirizzo di Google');
    ok(q.get('client_id') === '266986694624-am68f233rfanlq30ivs5idf3c7ilu9jh.apps.googleusercontent.com' && q.get('redirect_uri') === 'https://bdrkjcvsnpuaexvmzulf.supabase.co/auth/v1/callback', 'col nostro client e la callback di Supabase');
    // ritorno con errore solo nella query, come fa Supabase quando lo scambio non riesce
    await apri(U + '?error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code'); const t1 = await toast();
    ok(/non sono riuscito a entrare con google/i.test(t1), 'ritorno con errore nella ?query: avviso «' + t1 + '»'); ok(!/error/.test(p.url()), 'e l\'indirizzo è ripulito (' + p.url().replace(U, '/') + ')');
    await p.click('[data-v="me"]').catch(() => {}); await p.waitForTimeout(1500); await p.click('#accIn'); await p.waitForURL(/accounts\.google\.com/, { timeout: 15000 }).catch(() => {});
    await apri(U + '?error=server_error'); const t2 = await toast(); ok(/non sono riuscito a entrare con google/i.test(t2) && !/error/.test(p.url()), 'ritorno con solo ?error=…, dopo essere partiti: avviso «' + t2 + '», indirizzo ripulito');
    await p.click('[data-v="me"]').catch(() => {}); await p.waitForTimeout(1500); await p.click('#accIn'); await p.waitForURL(/accounts\.google\.com/, { timeout: 15000 }).catch(() => {});
    await apri(U + '#error=access_denied&error_description=The+user+denied'); const t3 = await toast(); ok(/annullato/i.test(t3), 'ritorno con «annullato» nel #: avviso «' + t3 + '»');
    ok((await p.evaluate(() => SFCloud.who()))?.anon === true, 'e si resta ospiti, col profilo di prima');
  } finally { console.log('errori di pagina: ' + (errs.length ? errs.join(' | ') : 'nessuno')); await b.close(); }
})();
