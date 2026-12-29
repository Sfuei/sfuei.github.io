// v46.2 · nel Profilo i quattro contatori sono timbrini: da ospite nuovo tutti a zero (tratteggiati, senza numero); dopo un cuore "preferiti" porta il numero e toccato scorre alla lista.
// Non scrive niente sul server: il cuore resta nella memoria del browser di prova.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', PC = !!process.env.PC;
let bad = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'FAIL ') + t); if (!c) bad++; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const p = await (await b.newContext({ ...(PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), locale: 'it-IT', timezoneId: 'Europe/Rome', deviceScaleFactor: 1 })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(6000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
  const leggi = () => p.evaluate(() => { const c = document.querySelector('#conti'); return { cls: c ? c.className : null, b: [...(c?.querySelectorAll('button') || [])].map(x => ({ k: x.dataset.k, zero: x.classList.contains('is-0'), n: (x.querySelector('b')?.textContent || '').trim(), w: Math.round(x.getBoundingClientRect().width), lab: x.getAttribute('aria-label') })) }; });
  await p.click('[data-v="me"]'); await p.waitForTimeout(900); let c = await leggi();
  ok(c.cls && /timbrini/.test(c.cls) && c.b.map(x => x.k).join() === 'fav,pin,go,msg', 'Profilo da ospite nuovo: quattro timbrini (preferiti, pin, ci vado, messaggi)');
  ok(c.b.length === 4 && c.b.every(x => x.zero && !x.n && x.w >= 40), 'a zero sono tratteggiati, senza numero e larghi abbastanza per il dito (' + c.b.map(x => x.w).join(', ') + ' px)');
  await p.screenshot({ path: '/tmp/t/timbrini-' + (PC ? 'pc' : 'tel') + '-0.png' });
  await p.click('[data-v="list"]'); await p.waitForTimeout(900);
  await p.locator('button.row[data-id] >> visible=true').first().click(); await p.waitForTimeout(1000); await p.click('#fav'); await p.waitForTimeout(600); await p.click('#x').catch(() => {}); await p.waitForTimeout(700);
  await p.click('[data-v="me"]'); await p.waitForTimeout(900); c = await leggi(); const f = c.b.find(x => x.k === 'fav') || {};
  ok(!f.zero && f.n === '1', 'dopo un cuore: "preferiti" non è più tratteggiato e porta il bollino 1 (' + JSON.stringify(f.lab) + ')');
  ok(c.b.filter(x => x.k !== 'fav').every(x => x.zero), 'gli altri tre restano a zero');
  await p.click('#conti [data-k="fav"]'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => { const g = document.querySelector('#gFav'), r = g?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight; }), 'toccato, scorre alla lista dei preferiti');
  await p.screenshot({ path: '/tmp/t/timbrini-' + (PC ? 'pc' : 'tel') + '-1.png' });
  console.log('errori: ' + (errs.join(' | ') || 'nessuno')); await b.close(); process.exit(bad ? 1 : 0); })();
