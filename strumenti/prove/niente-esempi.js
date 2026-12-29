// v46.11 · niente più cose di esempio: sulla mappa, in elenco, nel filtro «dagli utenti», nelle note, in legenda e nel Profilo
// non ci sono bollini ESEMPIO né pin, presenze, messaggi o note inventati. Ciò che c'è «dagli utenti» deve stare sul server.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', PC = !!process.env.PC;
const VP = PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const p = await (await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(5000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(2000); }
  const conta = () => p.evaluate(() => ({ classi: document.querySelectorAll('.esempio, .is-demo, .fake-n, em.es').length, bollini: (document.body.innerText.match(/\bESEMPIO\b|\bes\.\s|per ora esempi/gi) || []).length }));
  const serverPins = await p.evaluate(async () => (await SFCloud.pull()).pins.map(x => x.title));
  let c = await conta(); ok(c.classi === 0 && c.bollini === 0, 'mappa all\'apertura: nessun bollino o segno di esempio ' + JSON.stringify(c));
  await p.click('#cats [data-c="utenti"], #cats [data-cat="utenti"], #cats .c-utenti').catch(() => {}); await p.waitForTimeout(1200); if (!PC) { await p.click('[data-v="list"]'); await p.waitForTimeout(900); }
  const lista = await p.evaluate(() => [...document.querySelectorAll('button.row[data-id]')].filter(x => x.getBoundingClientRect().width > 0).map(x => ({ id: x.dataset.id, t: (x.querySelector('.row__t, b, strong, h3') || x).textContent.trim().slice(0, 50) })));
  const filtro = await p.evaluate(() => (document.querySelector('#cats .is-on, #cats [aria-pressed="true"]')?.textContent || '').trim());
  c = await conta(); ok(c.classi === 0 && c.bollini === 0, 'filtro «' + filtro + '», elenco: nessun segno di esempio ' + JSON.stringify(c));
  const finti = lista.filter(r => !/^[0-9a-f]{8}-/.test(r.id));
  ok(/utenti/i.test(filtro) && finti.length === 0, '«dagli utenti»: in elenco solo pin che stanno sul server (' + lista.length + ' in elenco, ' + serverPins.length + ' sul server, non del server: ' + JSON.stringify(finti.slice(0, 3)) + ')');
  await p.screenshot({ path: '/tmp/t/esempi-' + (PC ? 'pc' : 'tel') + '-utenti.png' });
  await p.click('#cats [data-c="note"], #cats [data-cat="note"], #cats .c-note').catch(() => {}); await p.waitForTimeout(1200); c = await conta(); const serverNote = await p.evaluate(async () => { const d = await SFCloud.pull(); return (d.marks || []).length; });
  const noteMappa = await p.evaluate(() => document.querySelectorAll('.mk .mark, .mk [class*="nota"], .mark-dot').length);
  ok(c.classi === 0 && c.bollini === 0, 'filtro note: nessun segno di esempio (note sul server ' + serverNote + ', puntini in mappa ' + noteMappa + ')');
  if (!PC) { await p.click('[data-v="map"]').catch(() => {}); await p.waitForTimeout(500); } await p.click('#leg').catch(() => {}); await p.waitForTimeout(900); const leg = await p.evaluate(() => document.body.innerText);
  ok(/da dove arriva/i.test(leg) && !/occhio al bollino/i.test(leg), 'legenda: c\'è «Da dove arriva», non più «Occhio al bollino»'); await p.screenshot({ path: '/tmp/t/esempi-' + (PC ? 'pc' : 'tel') + '-legenda.png' });
  ok(!errs.length, 'nessun errore di pagina' + (errs.length ? ' (' + errs.join(' | ') + ')' : '')); await b.close(); })();
