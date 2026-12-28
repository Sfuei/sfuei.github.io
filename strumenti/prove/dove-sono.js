// v45 · «dove sono?»: la posizione si chiede solo dopo un tocco, resta nella pagina, e senza permesso l'app lo spiega. Sola lettura: non scrive niente sul server.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
const VP = process.env.PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const apri = async o => { const ctx = await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome', ...o }); const p = await ctx.newPage(); p.errs = []; p.fuori = [];
    p.on('pageerror', e => p.errs.push(String(e).slice(0, 160)));
    p.on('request', q => { const u = q.url(); if (/[?&](lat|lon|lng)=|46\.40|13\.01/.test(u) && !/localhost|sfuei\.github\.io\/(map|eventi)/.test(u)) p.fuori.push(u.slice(0, 120)); });
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(5000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1200); } return p; };
  // 1 · all'apertura niente punto «tu» e niente chilometri
  let p = await apri({ geolocation: { latitude: 46.4063, longitude: 13.0147 }, permissions: ['geolocation'] });   // Tolmezzo
  ok(await p.locator('.mk .me, .me.is-qui').count() === 0, 'all\'apertura non c\'è nessun punto «tu» sulla mappa');
  ok(await p.isVisible('#quiB'), 'c\'è il pulsante «dove sono?»');
  ok(await p.evaluate(() => Object.keys(localStorage).filter(k => /gps|pos|qui/i.test(k)).length === 0), 'prima del tocco niente in memoria sulla posizione');
  // 2 · col permesso: puntino e «Qui vicino»
  await p.click('#quiB'); await p.waitForTimeout(4000);
  ok(await p.locator('.me.is-qui').count() >= 1, 'dopo il tocco compare il puntino della posizione'); if (!(await p.locator('.quiv').count())) { await p.click('#quiB'); await p.waitForTimeout(1500); } ok(await p.locator('.quiv').count() >= 1, 'e il pulsante, ora «qui vicino», apre la scheda con eventi e posti attorno');
  await p.screenshot({ path: '/tmp/t/qui-' + (process.env.PC ? 'pc' : 'tel') + '.png' });
  const mem = await p.evaluate(() => Object.entries(localStorage).filter(([k, v]) => /46\.40|13\.01/.test(v) || /gps/i.test(k)).map(([k, v]) => k + '=' + v.slice(0, 30)));
  ok(mem.every(x => /^sfuei\.gps=(true|false)$/.test(x)), 'in memoria resta solo sfuei.gps sì o no, mai le coordinate (' + (mem.join(', ') || 'niente') + ')');
  ok(p.fuori.length === 0, 'la posizione non parte verso nessun server ' + p.fuori.join(' | ')); ok(p.errs.length === 0, 'nessun errore di pagina ' + p.errs.join(' | ')); await p.close();
  // 3 · senza permesso: l'app lo spiega
  p = await apri({ permissions: [] }); await p.context().clearPermissions();
  await p.addInitScript(() => {}); await p.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, ko) => setTimeout(() => ko({ code: 1, message: 'negato', PERMISSION_DENIED: 1 }), 50); navigator.geolocation.watchPosition = (ok, ko) => { setTimeout(() => ko({ code: 1, message: 'negato', PERMISSION_DENIED: 1 }), 50); return 1; }; });
  await p.click('#quiB'); await p.waitForTimeout(2500); const t = (await p.locator('#toast').innerText().catch(() => '')).trim(), scheda = await p.locator('.quis').count();
  ok(scheda >= 1 || /posizione/i.test(t), 'posizione negata: l\'app lo dice (' + (scheda ? 'scheda «' + (await p.locator('.quis').first().innerText()).replace(/\s+/g, ' ').slice(0, 70) + '…»' : 'avviso «' + t + '»') + ')');
  ok(await p.locator('.me.is-qui').count() === 0 && p.errs.length === 0, 'nessun puntino e nessun errore di pagina ' + p.errs.join(' | ')); await p.close();
  await b.close(); })();
