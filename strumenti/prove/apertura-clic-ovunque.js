// L'apertura si lascia cliccando ovunque? Tanti punti (logo, scritta, disegno, foglietti, angoli) e tre momenti (subito, a metà animazione, ad animazione finita),
// da persona nuova e da persona che torna dopo più di mezz'ora (apertura corta). PC=1 per lo schermo grande. Non scrive niente.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', PC = !!process.env.PC;
const VP = PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
let bad = 0, tot = 0; const righe = [];
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const W = VP.viewport.width, H = VP.viewport.height;
  const punti = [['centro', .5, .5], ['logo', .5, .14], ['scritta sfuei', .5, .31], ['motto', .5, .43], ['disegno dei monti', .5, .55], ['primo foglietto', PC ? .28 : .5, PC ? .71 : .52], ['ultimo foglietto', PC ? .72 : .5, PC ? .71 : .77], ['angolo in basso a sinistra', .02, .97], ['angolo in alto a sinistra', .03, .03], ['bordo destro', .98, .6]];
  for (const chi of ['nuova', 'torna']) for (const [quando, ms] of [['subito', 150], ['a metà', 1300], ['alla fine', 5000]]) { if (chi === 'torna' && quando !== 'subito') continue;
    for (const [nome, fx, fy] of punti) { const ctx = await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage();
      await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
      if (chi === 'torna') await p.addInitScript(() => { try { localStorage.setItem('sfuei.intro', 'true'); localStorage.setItem('sfuei.visto', String(Date.now() - 3 * 3600e3)); } catch (e) {} });
      await p.goto(U, { waitUntil: 'commit' }); await p.waitForFunction(() => { const i = document.getElementById('intro'); return i && getComputedStyle(i).position === 'fixed'; }, null, { timeout: 30000, polling: 30 });
      await p.waitForTimeout(ms); const x = Math.round(W * fx), y = Math.round(H * fy);
      const st = await p.evaluate(([x, y]) => { const i = document.getElementById('intro'), e = document.elementFromPoint(x, y); return { giaVia: i.hidden || i.classList.contains('is-out'), sotto: e ? (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).split(' ')[0] : '')) : null, dentro: !!e && i.contains(e) }; }, [x, y]);
      if (st.giaVia) { righe.push('     ' + chi + ', ' + quando + ', ' + nome + ': l\'apertura se n\'era già andata da sola'); await ctx.close(); continue; }
      if (VP.hasTouch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
      await p.waitForTimeout(2600); const via = await p.evaluate(() => document.getElementById('intro').hidden); tot++; if (!via) bad++;
      righe.push((via ? 'OK   ' : 'FAIL ') + chi + ', ' + quando + ', ' + nome + ' (' + x + ',' + y + ', sotto il dito: ' + st.sotto + (st.dentro ? '' : ', FUORI dall\'apertura') + ')'); await ctx.close(); } }
  console.log(righe.join('\n')); console.log((PC ? 'PC' : 'telefono') + ': ' + (tot - bad) + ' su ' + tot + ' clic hanno fatto entrare'); await b.close(); process.exit(bad ? 1 : 0); })();
