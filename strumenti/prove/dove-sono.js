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
  // 3 e 4 · la posizione non arriva: l'app spiega perché, con i passi da fare e «Riprova» (v45.1; prima diceva solo «non riesco a trovarti»)
  const finto = async (cod, nome, attesi, dato) => { const p = await apri(dato ? { permissions: ['geolocation'], geolocation: { latitude: 46.4063, longitude: 13.0147 } } : { permissions: [] });   // senza permesso il browser di prova ha già un no salvato
    await p.evaluate(cod => { window.__w = 0; const ko = f => setTimeout(() => f({ code: cod, message: 'finto', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }), 60);
      navigator.geolocation.getCurrentPosition = (a, f) => { window.__w++; if (f) ko(f); }; navigator.geolocation.watchPosition = (a, f) => { window.__w++; if (f) ko(f); return window.__w; }; navigator.geolocation.clearWatch = () => {}; }, cod);
    await p.click('#quiB'); await p.waitForTimeout(1200); if (await p.isVisible('#quiSi').catch(() => false) && !(await p.locator('.quis.is-no').count())) { await p.click('#quiSi'); }
    await p.waitForTimeout(dato ? 9000 : 4000); const no = p.locator('.quis.is-no'), c = await no.count(), perche = c ? await no.first().getAttribute('data-perche') : '', passi = c ? await no.first().locator('.quis__l li').count() : 0, chiamate = await p.evaluate(() => window.__w);
    ok(c >= 1 && attesi.includes(perche), nome + ': scheda che spiega (' + (perche || 'nessuna scheda') + ', ' + passi + ' passi, ' + chiamate + ' richieste al browser)');
    ok(c >= 1 && passi >= 1 && await p.isVisible('#quiSi'), nome + ': ci sono i passi da fare e «Riprova»');
    if (c) console.log('     ' + (await no.first().innerText()).replace(/\s+/g, ' ').slice(0, 230) + '…'); await p.screenshot({ path: '/tmp/t/qui-no-' + cod + (process.env.PC ? '-pc' : '') + '.png' });
    ok(await p.locator('.me.is-qui').count() === 0 && p.errs.length === 0, nome + ': nessun puntino e nessun errore di pagina ' + p.errs.join(' | ')); await p.close(); return chiamate; };
  await finto(1, 'posizione negata', ['negato', 'sistema']);
  const n2 = await finto(2, 'permesso dato ma niente posizione', ['introvabile'], true); ok(n2 >= 2, 'prima di arrendersi riprova da sola senza alta precisione (' + n2 + ' richieste)');
  await b.close(); })();
