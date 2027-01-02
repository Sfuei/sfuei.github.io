{
const { H, M, day, CATS, EVENTS, TOWNS, SRC } = SF;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('sfuei.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sfuei.' + k, JSON.stringify(v)); } catch {} }
};
const wide = matchMedia('(min-width: 900px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const boot = window.claude?.hot?.data ?? {};
const cloud = window.SFCloud || null;
const R = { pins: [], go: {}, mine: new Set(), notes: {}, still: {}, marks: [], pv: {}, ok: false };

/* ---------- stato ---------- */
let mine = store.get('pins', []).map(e => (e.e === null ? { ...e, e: Infinity } : e));
let going = store.get('going', []);
let myNotes = store.get('notes', {});
let still = store.get('still', []);
let nick = store.get('nick', '');
let myMarks = store.get('marks', []);   // note lasciate da me (solo senza bacheca condivisa)
let mvotes = store.get('mvotes', {});    // id nota → 1 utile, -1 inutile
let pvotes = store.get('pvotes', {});    // id posto → 1 vale la visita, -1 si può saltare (per ora solo su questo dispositivo)
/* preferiti: un cuore su qualsiasi cosa (evento, posto, pin di una persona, nota). Restano su questo dispositivo.
   Di ognuno si tiene la fine (e): un evento finito esce da solo, posti e note (e = 0) restano */
let favs = (f => Array.isArray(f) ? f : [])(store.get('favs', [])).filter(f => f && typeof f.id === 'string' && !(f.e && f.e < Date.now()));
let favNew = null;                       // appena messo: il cuore fa il suo saltello
const isFav = (id, note) => favs.some(f => f.id === id && !f.n === !note);
const setFav = (x, note) => { const on = !isFav(x.id, note), k = (note ? 'n:' : '') + x.id;
  favs = favs.filter(f => !(f.id === x.id && !f.n === !note)); if (on) favs.push({ id: x.id, n: note ? 1 : 0, e: isFinite(x.e) ? x.e : 0, at: Date.now() });
  store.set('favs', favs); favNew = on ? k : null; if (on) setTimeout(() => { if (favNew === k) favNew = null; }, 900); return on; };
let mode = 'pin';
let when = boot.when ?? 0;            // 'now' oppure 0..6 = giorni da oggi
const ALLC = Object.keys(CATS).concat('note');
let only = null;                      // categoria scelta: null = tutte
let kidsAll = true, kidsFree = false, kidsAge = null;  // «Per i più piccoli» è una pagina sua: tutti i giorni insieme, finché non scegli un giorno
/* sagre: genere «Sagra», campo sagra o la parola nel titolo. Hanno un simbolo loro e un cartellino che c'è solo quando ne è in programma almeno una */
const isSagra = e => !e.user && isFinite(e.e) && (e.sagra === true || /^sagr[ae]$/i.test(e.tag || '') || /\bsagr[ae]\b/i.test(e.t || ''));
const SPEC = { kids: { n: 'Per i più piccoli', is: e => !!e.kids }, sagre: { n: 'Sagre', is: e => isSagra(e) } };
const hasSagre = () => all().some(e => isSagra(e) && e.e > Date.now());
const kidsPage = () => !!SPEC[only] && kidsAll && !q.trim();
let cats = new Set(ALLC);
let q = boot.q ?? '';
let view = boot.view ?? 'map';
let selected = null;
let draft = { cat: 'incontri', start: 0, dur: 3 * H, at: null };
window.claude?.hot?.snapshot?.(() => ({ when, q, view }));

/* ---------- stile dei caratteri (in prova: si sceglie dal profilo) ---------- */
const FONTS = { a: 'A · Elegante', b: 'B · Manifesto', c: 'C · Sagra' };
let font = 'a'; /* scelta di grafica: stile A (Fraunces + Schibsted Grotesk + Caveat). B e C restano solo nel CSS */
const setFont = f => { font = f; document.documentElement.className = document.documentElement.className.replace(/\bft-\w\b/g, '').trim() + ' ft-' + f; };
setFont(font);

/* ---------- tempo ---------- */
const GG = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const GGL = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const FESTE = { '12-24': 'vigilia di Natale', '12-25': 'Natale', '12-26': 'Santo Stefano', '12-31': 'San Silvestro', '1-1': 'Capodanno', '1-5': 'vigilia dell’Epifania', '1-6': 'Epifania', '2-14': 'San Valentino', '4-25': 'Liberazione', '5-1': 'Primo maggio', '8-15': 'Ferragosto', '11-1': 'Ognissanti' };
const dayLabel = k => { const d = new Date(); d.setDate(d.getDate() + k); const f = FESTE[(d.getMonth() + 1) + '-' + d.getDate()]; return (k === 0 ? 'Oggi' : k === 1 ? 'Domani, ' + GG[d.getDay()].toLowerCase() + ' ' + d.getDate() : GG[d.getDay()] + ' ' + d.getDate()) + (f ? ' · ' + f : k > 1 ? ' ' + MESI[d.getMonth()] : ''); };
const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const dayOff = t => { const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(t); b.setHours(0, 0, 0, 0); return Math.round((b - a) / (24 * H)); };
const dayName = t => { const o = dayOff(t), d = new Date(t); return o === 0 ? 'Oggi' : o === 1 ? 'Domani' : GG[d.getDay()] + ' ' + d.getDate(); };
/* l'ultimo giorno di un evento lungo: vicino si dice col giorno, lontano con la data */
const dayFar = t => { const d = new Date(t); return dayOff(t) > 6 ? d.getDate() + ' ' + MESI[d.getMonth()] : dayName(t).toLowerCase(); };
const span = e => e.c === 'poi' && !isFinite(e.e) ? 'Sempre' : e.f === 't' ? (dayOff(e.e) !== dayOff(e.s) ? (dayOff(e.s) <= 0 ? 'Fino a ' + dayFar(e.e) : dayName(e.s) + ' → ' + dayFar(e.e)) + ' · orari sul sito' : dayName(e.s) + ' · orario da verificare') : e.f === 'o' ? dayName(e.s) + ' dalle ' + hm(e.s) : dayName(e.s) + ' ' + hm(e.s) + ' → ' + (dayOff(e.e) !== dayOff(e.s) && e.e - e.s > 12 * H ? dayName(e.e) + ' ' : '') + hm(e.e);
const isLive = e => isFinite(e.e) && e.f !== 't' && e.s <= Date.now() && e.e > Date.now();
const lungo = e => isFinite(e.e) && e.f === 't' && dayOff(e.e) !== dayOff(e.s);   /* dura più giorni e la fonte non dà un orario: presepi, mostre, mercatini */
const left = e => Math.round((e.e - Date.now()) / M);
const range = () => when === 'later' ? [day(7, 6), Infinity] : when === 'now' ? [Date.now(), Date.now() + 1] : when === 0 ? [Date.now(), day(1, 6)] : [day(when, 6), day(when + 1, 6)];
/* da dove parto: serve solo per le distanze e resta su questo dispositivo */
const TW = window.SF_TOWNS || [];
let home = store.get('home', null);      // { n, ll } = il comune scelto dalla persona, oppure null = nessuno
/* v45 · la posizione vera non si salva mai: un «parto da» letto dal telefono con le versioni di prima si butta */
if (home && (!Array.isArray(home.ll) || /^(vicino a |la tua posizione$)/.test(home.n || ''))) { home = null; store.set('home', null); }
let qui = null;                           // v45 · { ll, acc }: la posizione vera, solo dentro la pagina
let quiStato = 'spento', quiW = null, quiVuole = store.get('gps', false), quiDopo = 'mappa', vuoleVicini = false;
const inFvg = ll => ll[0] > 12.3 && ll[0] < 14 && ll[1] > 45.5 && ll[1] < 46.7;   /* i limiti della tavola */
let near = store.get('near', false);     // elenco dal più vicino
const origin = () => qui ? qui.ll : home ? home.ll : null;
const homeName = () => qui ? 'dove sei' : home ? home.n : '';
const dist = (ll, a = origin()) => { if (!a) return NaN; const R = 6371, r = x => x * Math.PI / 180;
  const h = Math.sin(r(ll[1] - a[1]) / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(ll[1])) * Math.sin(r(ll[0] - a[0]) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)); };
const km = ll => dist(ll).toFixed(1).replace('.', ',') + ' km';
const kmShort = ll => { const d = dist(ll); return d < 1 ? 'qui vicino' : Math.round(d) + ' km'; };
const byDist = (a, b) => dist(a.ll) - dist(b.ll);
const nrm = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/* ---------- dati ---------- */
/* Simboli: tutti con la stessa penna (art.js). La forma del timbro dice che cos'è, il disegno dice cosa trovi. */
const D = (d, x = '') => `<svg class="art" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/>${x}</svg>`;
const ART = Object.fromEntries(Object.entries(window.SF_ART || {}).map(([k, [d, x]]) => [k, D(d, x)]));
/* v46.14 · sei simboli in più per i tipi di Attacca, disegnati con la stessa penna degli altri */
const ART3 = {"cassa":"M16.36 8.57L15.53 7.64L14.89 7.14L14.38 7.04L13.77 7.14L13.25 7.38L12.93 7.77L12.25 9.34L12.21 9.83L12.54 10.18L13.85 10.83L14.39 11.01L14.86 10.97L15.48 10.54L16.33 9.63L16.55 9.1ZM25.12 11.52L25.8 13.05L27.05 15.02L27.34 15.84L27.33 16.29L27.08 17.13L26.31 18.67L25.57 20.46L25.54 20.69L25.68 21.13L25.84 21.29L26.28 21.44L26.72 21.29L28.23 19.64L28.84 18.42L29.21 17.46L29.43 16.45L29.46 15.75L29.35 15.07L29.15 14.41L28.39 12.86L27.69 11.68L26.56 10.48L26.3 10.35L26.01 10.3L25.72 10.35L25.46 10.48L25.26 10.69L25.12 10.95L25.08 11.23ZM5.42 5.33L5.52 8.39L5.38 12.82L5.47 15.54L5.46 17.92L5.68 20.63L6.02 28.46L6.08 28.85L6.26 29.2L6.54 29.48L6.89 29.65L7.58 29.77L12.34 29.65L17.45 29.63L20.85 29.73L22.61 29.56L23.43 29.2L23.7 28.94L23.87 28.6L23.95 27.71L23.86 24.99L23.64 22.62L23.71 19.56L23.47 14.8L23.11 12.09L22.99 6.99L22.82 3.71L22.77 3.37L22.61 3.05L22.36 2.81L22.05 2.65L21.71 2.59L17.24 2.89L14.86 2.86L12.48 3.08L9.76 2.88L6.75 2.89L6.43 2.94L6.13 3.09L5.66 3.63L5.51 3.94L5.45 4.28ZM14.73 27.31L8.45 27.23L7.92 17.92L7.87 12.82L7.99 10.43L7.98 8.73L7.83 5.04L9.76 4.98L12.48 5.1L14.86 4.91L17.24 5L20.55 4.82L20.74 12.09L21.14 15.14L21.42 19.9L21.5 22.62L21.78 24.99L21.64 27.15L18.13 27.13ZM15.69 19.25L15.3 18.82L14.93 18.6L14.62 18.57L14.06 18.71L13.78 18.88L13.51 19.24L13.3 19.85L13.32 20.16L13.53 20.45L14 20.8L14.51 20.95L14.97 20.91L15.69 20.28L15.92 19.96L15.93 19.63ZM8.78 17.22L8.29 18.19L8.09 19.27L8.25 20.68L8.72 22.32L9.2 23.27L9.88 24.08L10.96 24.95L11.87 25.46L12.86 25.83L14.24 26.02L15.65 25.94L17 25.64L17.94 25.2L18.79 24.53L19.48 23.76L20.2 22.56L20.72 21.04L20.94 20L20.93 18.95L20.7 17.55L20.44 16.89L20.07 16.27L19.29 15.54L18.37 15.04L17.08 14.6L15.41 14.3L14.06 14.31L12.71 14.51L11.73 14.79L10.49 15.46L9.43 16.4ZM13.52 23.79L12.88 23.49L12.04 22.87L11.53 22.43L11.08 21.8L10.78 20.94L10.55 19.95L10.53 19.22L10.76 18.66L11.4 17.86L12.19 17.21L12.77 16.89L14.07 16.51L15.07 16.44L15.75 16.5L16.73 16.77L17.67 17.18L18.09 17.49L18.29 17.76L18.47 18.28L18.57 18.95L18.52 20.78L18.37 21.36L17.93 22.2L17.23 23.15L16.73 23.54L16.37 23.71L15.69 23.91L14.95 23.99L14.11 23.94Z","basket":"M4.55 9.9L3.88 11.16L3.49 12.13L3.2 13.13L2.97 14.54L2.9 16.25L2.97 17.62L3.25 18.99L3.66 19.94L4.36 21.14L5 21.93L6.23 23.14L7.7 24.33L7.84 24.76L8.02 24.93L8.24 25.04L8.72 25.05L10.41 25.95L12.87 26.98L13.85 27.26L15.6 27.55L15.85 27.89L16.26 28.03L16.68 27.89L16.87 27.67L18.9 27.67L20.62 27.43L22.22 26.94L23.44 26.36L23.99 26.02L24.75 25.4L25.67 24.47L26.49 23.42L27.27 21.97L28.18 19.68L28.49 19.38L29.03 18.18L29.25 17.18L29.28 16.48L29.19 15.44L28.94 14.07L28.73 13.41L28.31 12.47L26.95 10.08L26.06 9.05L24.87 8.1L24.72 7.7L24.53 7.5L24.28 7.38L23.89 7.36L22.59 6.43L21.44 5.74L20.23 5.1L19.28 4.72L17.26 4.31L14.56 3.99L12.86 4.09L11.82 4.28L11.16 4.48L10.52 4.75L9.29 5.41L7.06 7.02L5.58 8.5ZM12.33 24.33L10.38 23.34L12.56 19.03L12.89 18.05L13.05 17.16L14.37 17.01L14.31 18.66L14.63 21.03L14.81 23.41L15.03 25.24L13.88 24.98ZM8.42 21.93L7.31 20.94L6.3 19.73L5.66 18.57L5.45 17.92L5.38 17.37L6.22 17.44L7.58 17.38L10.47 17.4L9.91 18.89ZM16.58 16.8L18.91 16.73L19.15 17.91L19.91 19.81L21.73 23.12L22.67 24.25L21.48 24.66L19.51 25.11L17.07 25.33L16.77 23.41L16.48 19ZM21.45 16.78L25.22 17.38L26.85 17.3L26.65 17.62L25.98 19.81L25.22 21.65L24.69 22.53L24.11 23.22L23.75 22.09L21.77 17.78ZM5.42 15.43L5.7 13.58L6.24 11.93L6.88 10.74L7.65 9.7L9.43 13.06L10.31 14.92L7.24 15.1L5.88 15.28ZM9.08 8.41L10.96 7.13L12.21 6.61L13.54 6.37L15.04 6.38L14.93 8.12L14.89 10.86L14.59 14.51L12.92 14.69L12.64 13.84L11.85 12.26L10.94 10.84L9.54 8.92ZM17.17 6.65L18.55 6.96L19.5 7.32L20.99 8.08L22.27 8.9L20.27 11.8L19.62 13.06L19.15 14.3L16.79 14.33L17.06 10.86L17.09 8.12ZM24.09 10.27L24.73 10.86L25.13 11.4L25.98 12.88L26.57 14.12L26.97 15.49L25.59 15.05L23.53 14.8L21.74 14.49L22.2 13.44L23.51 11.19Z","bici":"M19.05 6.44L17.52 7.03L17.3 7.25L17.16 7.52L17.12 7.82L17.16 8.12L17.3 8.39L17.52 8.6L17.79 8.74L19.43 8.84L19.89 8.77L20.39 11.04L19.8 10.94L18.78 10.97L14.1 11.43L14.02 11.03L13.78 10.48L15.35 10.08L15.57 9.97L15.86 9.57L15.86 9.08L15.75 8.86L15.57 8.68L15.16 8.54L13.21 8.25L12.53 8.3L11.49 8.45L10.22 8.83L9.76 9.16L9.58 9.7L9.76 10.24L9.96 10.45L10.22 10.58L11.69 10.73L11.75 11.76L12.01 12.5L10.68 14.51L9.69 16.15L8.51 15.78L7.52 15.65L6.52 15.78L5.6 16.12L4.18 16.97L3.21 17.82L2.61 18.59L2.02 19.77L1.76 20.73L1.64 21.72L1.67 22.39L1.86 23.38L2.09 24.01L2.55 24.91L2.96 25.45L3.68 26.15L4.52 26.72L5.44 27.16L6.07 27.38L6.74 27.51L7.41 27.56L8.44 27.45L9.1 27.28L9.75 27.02L10.95 26.33L11.97 25.37L12.4 24.81L12.92 23.9L13.23 22.84L14.44 22.83L15.48 22.67L15.82 22.86L16.16 22.92L16.8 22.85L17.11 22.7L17.35 22.46L18.81 19.73L19.71 18.25L19.16 19.39L18.89 20.39L18.74 21.78L18.86 22.83L19.06 23.49L19.73 24.71L20.36 25.5L21.38 26.44L22.59 27.11L23.56 27.42L24.95 27.64L25.98 27.63L27.04 27.44L28.35 26.83L29.18 26.2L29.95 25.41L30.63 24.15L30.81 23.46L30.76 23.1L30.57 22.75L30.74 21.88L30.8 21.21L30.74 20.21L30.55 19.22L30.11 18.29L29.72 17.74L28.97 17L28.15 16.42L27.21 15.92L26.27 15.59L24.9 15.36L24.1 15.36L23.09 12.73L21.98 8.22L23.25 7.63L23.51 7.4L23.66 6.94L23.51 6.47L23.12 6.19L22.87 6.15L20.77 6.17ZM21.52 14.83L21.89 16.04L20.9 16.83L19.97 17.86L20.58 16.84ZM22.53 18.38L23.28 20.22L24.31 21.78L24.7 22.07L25.19 22.07L25.41 21.96L25.69 21.56L25.73 21.32L25.47 19.1L24.99 17.85L25.81 18.1L26.64 18.49L27.77 19.21L28.23 19.65L28.56 20.22L28.75 20.9L28.77 21.88L28.63 22.56L28.43 23.18L28.31 23.35L27.64 24.16L27.16 24.6L26.58 24.98L25.94 25.2L25.29 25.24L24.61 25.19L23.65 24.95L23.06 24.7L22.25 24.09L21.81 23.61L21.31 22.86L21.15 22.45L21.06 21.78L21.11 20.96L21.33 20.09L21.61 19.47L22.01 18.91ZM8.23 18.3L7.12 20.28L6.79 21.14L6.55 21.36L6.42 21.62L6.38 21.9L6.42 22.18L6.55 22.44L6.75 22.64L7.01 22.78L8.66 23.09L11.01 23L10.99 23.11L10.22 24.12L9.21 24.84L7.85 25.3L6.96 25.32L6.12 25.06L5.52 24.77L4.96 24.39L4.5 23.91L4.2 23.44L3.92 22.71L3.8 22.05L3.83 21.29L4.18 20.13L4.52 19.57L4.93 19.09L5.73 18.54L6.61 18.16L6.91 18.09L7.52 18.08ZM9.25 20.69L10.09 19.24L10.63 19.84L10.95 20.53ZM11.47 17.14L12.8 15.11L13.99 18.55L14.49 20.37L13.29 20.31L13.05 19.37L12.6 18.42L12.22 17.87ZM14.39 13.62L19.62 13.3L18.44 15.94L16.58 19.38L16.06 17.52L15.03 15Z","dado":"M21.5 10.17L21.27 9.86L20.83 9.48L20.3 9.25L19.93 9.24L19.39 9.39L19.08 9.61L18.75 10.05L18.73 10.39L18.95 11.07L19.27 11.52L19.77 11.8L20.37 11.88L20.94 11.63L21.37 11.21L21.61 10.67ZM12.87 11.59L12.51 11.14L12.01 10.78L11.66 10.68L11.1 10.75L10.79 10.95L10.38 11.48L10.17 12L10.18 12.51L10.39 12.88L10.88 13.34L11.42 13.49L12 13.4L12.6 13.07L12.95 12.62L13.05 12.1ZM5.06 7.74L5.17 8.18L5.3 9.6L5.89 11.96L6.2 17.39L6.91 21.75L7.38 25.47L7.55 26.47L7.73 26.81L8.15 27.21L8.48 27.38L8.86 27.44L10.18 27.2L15.29 26.53L17.94 25.88L20.28 25.48L23.25 24.71L26.61 24.26L26.95 24.09L27.22 23.82L27.39 23.48L27.49 22.82L27.34 21.12L27.01 18.75L26.44 15.73L25.35 8.66L24.86 6.35L24.71 5.35L24.62 4.89L24.47 4.61L24.25 4.39L23.97 4.25L23.2 4.1L21.16 4.3L18.14 4.9L14.54 5.97L13.5 6.21L9.46 6.5L7.4 6.52L6.4 6.66L5.74 6.8L5.46 6.94L5.25 7.16L5.11 7.44ZM14.83 24.02L9.67 24.84L8.73 20.43L8.21 17.39L7.91 11.94L7.75 10.96L7.21 8.76L7.41 8.69L8.77 8.65L13.54 8.3L14.88 8.12L17.56 7.52L21.16 6.48L22.8 6.16L23.13 11.07L23.44 12.8L24.66 18.43L25.01 22.04L22.14 22.41L19.5 23.08L16.82 23.53ZM17.81 15.58L17.47 15.16L17.13 14.92L16.35 14.59L15.86 14.53L15.51 14.71L14.96 15.32L14.79 15.7L14.79 16.04L15.01 16.51L15.49 16.91L16.01 17.12L16.69 17.14L17.11 16.98L17.55 16.52L17.87 15.9ZM22.35 19.38L22.24 19.1L21.96 18.93L20.54 18.63L20.18 18.77L19.86 19.1L19.65 19.46L19.62 19.95L19.93 20.64L20.37 21.07L20.75 21.14L21.68 21.04L21.96 20.94L22.16 20.7L22.32 20.09ZM13.74 20.86L13.34 20.49L12.9 20.21L12.1 20.01L11.73 20.05L11.47 20.28L11.24 20.81L11.2 21.42L11.29 21.79L11.62 22.12L12.23 22.42L12.57 22.52L12.92 22.47L13.61 22.05L13.92 21.61L13.99 21.3Z","carte":"M5.65 13.26L5.13 16.28L4.85 21.4L4.78 21.99L4.62 22.54L4.68 22.88L4.84 23.19L5.08 23.44L5.39 23.6L6.54 23.84L8.82 24.55L9.49 24.67L10.72 24.72L10.69 25.14L10.74 25.48L10.9 25.79L11.14 26.03L11.84 26.34L14.15 26.89L23.2 28.68L23.56 28.63L23.88 28.46L24.32 27.98L24.49 27.66L24.79 25.98L25.45 23.35L26.17 17.7L27.12 12.19L27.23 11.18L27.16 10.56L26.99 10.22L26.72 9.95L26.38 9.78L20.67 8.95L18.05 8.23L16.43 7.68L14.71 7.41L13.35 6.78L9.44 5.61L7.97 5.32L7.64 5.38L7.34 5.53L6.94 5.91L6.7 6.15L6.55 6.44L6.31 8.38L5.88 10.89ZM10.95 23.08L9.5 22.45L7.03 21.67L7.31 15.94L7.72 13.6L7.99 10.89L8.54 7.59L12.72 8.73L13.49 8.83L13.22 9.98L12.82 12.67L12.19 15.66ZM22.31 26.22L12.96 24.29L13.13 22.86L15.24 9.78L16.69 10.19L22.03 11.28L24.71 11.95L24.15 16.21L22.54 24.54ZM17.88 13.01L14.95 16.77L14.53 17.47L14.47 17.87L14.59 18.68L15.6 20.56L17.59 23.7L18.15 24.32L18.44 24.46L18.75 24.51L19.07 24.46L19.35 24.32L19.97 23.77L21.87 20.94L23.29 19L23.43 18.71L23.49 18.39L23.54 18.07L23.49 17.75L22.08 15.01L21.22 13.54L20.51 12.49L20.27 12.25L19.94 12.08L19.29 12.04L18.95 12.1L18.64 12.25Z","skate":"M2.39 12.15L2.66 13.79L3.32 15.07L3.82 15.6L4.36 16.03L5.3 16.54L5.95 16.77L6.99 16.97L8.02 17.05L17.89 17.32L20.59 17.04L25.38 16.3L26.36 16.08L27.3 15.71L28.23 15.12L28.77 14.58L29.19 14.01L29.47 13.31L29.81 11.45L29.77 11.19L29.46 10.77L29.22 10.65L28.7 10.65L28.46 10.77L28.07 11.15L27.53 11.94L26.79 12.8L26.27 13.19L25.83 13.36L24.56 13.66L23.28 13.85L17.55 14.62L14.82 14.91L8.02 14.72L7.22 14.66L6.68 14.53L6.08 14.26L5.56 13.85L5.27 13.43L4.45 11.8L4.01 11.33L3.73 11.18L3.41 11.13L3.09 11.18L2.81 11.33L2.58 11.55L2.44 11.84ZM24.61 19.47L23.56 18.43L22.82 17.93L22.18 17.85L21.39 17.96L20.72 18.21L20.51 18.39L20.07 19.39L19.55 20.24L19.44 20.52L19.46 20.78L19.63 21.01L19.93 21.23L21.01 21.82L21.92 22.46L22.22 22.6L22.53 22.65L22.85 22.59L23.19 22.45L23.83 21.99L24.57 21.12L24.88 20.43L24.91 20.1L24.81 19.79ZM12.96 19.91L11.66 18.54L11.02 18.07L10.69 17.97L9.99 18.1L8.8 18.82L8.34 19.42L8.16 19.97L8.07 20.69L8.11 21.36L8.3 21.94L8.63 22.43L8.87 22.58L9.18 22.67L10.37 22.63L11.52 22.39L12.27 21.84L12.85 21.18L13.06 20.82L13.16 20.5L13.11 20.2Z"};
Object.entries(ART3).forEach(([k, d]) => { ART[k] = D('', `<path d="${d}" fill="currentColor" stroke="none" fill-rule="evenodd"/>`); });
const CSYM = { musica: 'nota', cultura: 'teatro', feste: 'bandierine', cibo: 'posate', sport: 'pallone', incontri: 'fumetti', poi: 'castello', utenti: 'puntina', note: 'foglietto' };
const GSYM = { 'classica': 'pianoforte', 'pop sinfonico': 'pianoforte', 'concerto': 'chitarra', 'rock': 'chitarra', 'canzone d’autore': 'microfono', 'dj set': 'cuffie', 'elettronica': 'cuffie', 'funk': 'tamburo', 'jazz': 'tamburo', 'gospel': 'microfono',
  'mostra': 'tavolozza', 'arte digitale': 'tavolozza', 'teatro': 'teatro', 'teatro ragazzi': 'teatro', 'musical': 'teatro', 'stand-up': 'microfono', 'letteratura': 'libro', 'circo': 'tendone', 'visita': 'segnavia', 'cinema': 'cinema', 'film': 'cinema', 'danza': 'danza', 'balletto': 'danza', 'conferenza': 'leggio', 'incontro': 'leggio', 'lezione': 'leggio',
  'per bambini': 'palloncino', 'scienza': 'atomo', 'folk': 'chitarra',
  'falò dell’epifania': 'fuoco', 'epifania': 'stella', 'fiaccolata': 'fiammella', 'presepe': 'presepe', 'mercatino': 'mercatino', 'capodanno': 'coriandoli', 'visita guidata': 'segnavia',
  'laboratorio': 'forbici', 'tombola': 'biglietto', 'vela': 'vela' };
/* generi larghi: il titolo dice di più («Partenza dei Re Magi», «… djset»), quindi il loro disegno vale solo se il titolo non ne suggerisce uno */
const GLATE = { 'natale': 'alberello', 'storia': 'pergamena', 'rievocazione': 'pergamena' };
const TSYM = [[/planetari/i, 'pianeta'], [/presep/i, 'presepe'], [/re magi/i, 'stella'], [/tombol/i, 'biglietto'], [/dj ?set/i, 'cuffie'], [/krampus|toifl|perchten/i, 'diavolo'], [/albero/i, 'alberello'], [/mercatin|creattiv/i, 'mercatino'], [/lantern|advent|candel/i, 'candela'], [/pattin|on ice/i, 'pattino'], [/marcia|corsa|bavisela|camminata|escursion|trekking|c[ji]aspol/i, 'passi'],
  [/aperitiv|vino|calic|brindisi/i, 'calice'], [/birr|beers?\b/i, 'birra'], [/trenino|treno/i, 'treno'], [/calcett|calcio|partita/i, 'pallone'], [/torneo|gara|trofeo/i, 'trofeo'], [/chitarr/i, 'chitarra'], [/concerto|live/i, 'nota']];
/* famiglie dei posti: forma del timbro e colore del disegno */
const FAM = {
  storia: { n: 'Da vedere', x: 'città, castelli, chiese, musei, borghi', sh: 'tondo', col: '#C2410C' },
  natura: { n: 'Natura', x: 'monti, laghi, grotte, riserve', sh: 'tondo', col: '#15803D' },
  tipico: { n: 'Mestieri e sapori', x: 'musei di paese, botteghe, caffè storici', sh: 'tondo', col: '#0E7490' },
  foto: { n: 'Da fotografare', x: 'panorami e scorci', sh: 'foto', col: '#1D4ED8' },
  folklore: { n: 'Folklore', x: 'feste, riti e leggende', sh: 'sigillo', col: '#7C3AED' },
  memoria: { n: 'Memoria', x: 'luoghi dove è successo qualcosa da ricordare', sh: 'memoria', col: '#FBF8EE' }
};
const KFAM = { citta: 'storia', castelli: 'storia', sacro: 'storia', musei: 'storia', archeologia: 'storia', borghi: 'storia', natura: 'natura', tipico: 'tipico', foto: 'foto', tradizioni: 'folklore', leggende: 'folklore', memoria: 'memoria' };
/* disegni doodle grandi: ci sono solo se la pagina carica doodle.js */
const DD = window.SF_DOODLE || null;
const ill = (k, cls = '') => { const v = DD && DD['ill:' + k]; return v ? `<svg class="ill ${cls}" viewBox="0 0 ${v[0]} ${v[1]}" aria-hidden="true"><path d="${v[2]}" fill="currentColor" fill-rule="evenodd"/></svg>` : ''; };
/* v48 · il foglio, la mascotte: il simbolo del logo con gli occhi. Compare solo quando l'app parla (apertura, niente trovato,
   attaccato): una per schermata, mai sulla mappa in mezzo ai foglietti. Disegni del thread della mascotte, solo path ed ellipse */
const FOGLIO = { lato: ["12 6 37 47", "<path d=\"M16.74 23.42L16.61 30.64L16.73 34.04L16.7 38.8L16.87 45.25L16.87 48.99L16.96 49.6L17.14 49.73L17.62 49.83L22.38 50.13L28.5 50.3L33.58 50.66L34.11 50.61L34.25 50.33L34.37 47.27L34.33 40.06L37.18 39.94L43.98 39.81L44.23 39.67L44.38 39.36L44.41 29.74L44.27 22.93L44.1 22.44L43.82 22.3L40.74 22.26L32.24 22.42L28.16 22.58L24.08 22.82L17.28 22.77L16.83 22.81L16.66 22.93L16.61 23.25Z\" fill=\"#0A0A0A\" fill-rule=\"evenodd\"/><path d=\"M36.89 43.16L36.98 43.29L36.78 50.17L36.85 50.38L37.14 50.53L37.36 50.46L38.78 49.04L44.61 42.9L44.68 42.68L44.61 42.46L44.31 42.31L42.58 42.41L37.15 42.81L36.93 42.92Z\" fill=\"#0A0A0A\" fill-rule=\"evenodd\"/><path d=\"M25.82 11.48L25.45 12.14L25.24 13.21L25.28 14.24L25.49 15.3L25.87 16.25L26.42 17.19L27.13 18.01L27.95 18.62L28.63 18.91L29.69 19.14L30.7 19.19L31.77 19.04L32.72 18.69L33.66 18.15L34.47 17.45L35.06 16.63L35.48 15.63L35.72 14.59L35.79 13.57L35.67 12.49L35.39 11.51L35.07 10.83L34.61 10.24L33.8 9.63L32.81 9.17L31.82 8.9L31.07 8.84L29.99 8.99L28.71 9.47L27.45 10.14L26.6 10.71Z\" fill=\"#FF2E88\" fill-rule=\"evenodd\"/><path d=\"M21.66 27.62L21.27 28.26L20.87 29.2L20.7 29.87L20.63 30.61L20.69 31.63L20.84 32.37L21.06 33.01L21.38 33.69L21.76 34.25L22.26 34.82L22.79 35.23L23.46 35.58L24.1 35.79L24.85 35.89L25.6 35.76L25.98 35.59L26.81 35L27.54 34.19L27.94 33.54L28.34 32.61L28.56 31.54L28.58 30.42L28.41 29.34L28.03 28.32L27.37 27.47L26.56 26.86L25.57 26.42L24.84 26.28L23.76 26.33L22.78 26.64L22.16 27.06Z\" fill=\"#FFFDF8\" fill-rule=\"evenodd\"/><ellipse cx=\"23.11\" cy=\"31.82\" rx=\"1.78\" ry=\"1.96\" fill=\"#0A0A0A\"/><path d=\"M33.17 27.45L32.74 27.97L32.35 28.62L32.11 29.25L31.97 29.99L31.92 31.01L32 31.68L32.2 32.39L32.38 32.76L32.78 33.3L33.56 34.05L34.39 34.64L35.04 34.99L35.67 35.24L36.39 35.36L36.79 35.31L37.46 35.02L38.25 34.39L38.96 33.57L39.5 32.63L39.86 31.67L40.04 30.65L40 29.97L39.82 29.23L39.36 28.23L38.77 27.38L38.01 26.59L37.46 26.19L36.68 25.88L35.93 25.89L34.95 26.2L34 26.74Z\" fill=\"#FFFDF8\" fill-rule=\"evenodd\"/><ellipse cx=\"34.51\" cy=\"31.22\" rx=\"1.78\" ry=\"1.96\" fill=\"#0A0A0A\"/>"],
  festa: ["8 0 44 54", "<g transform=\"rotate(-7 30 40)\"><path d=\"M16.74 23.42L16.61 30.64L16.73 34.04L16.7 38.8L16.87 45.25L16.87 48.99L16.96 49.6L17.14 49.73L17.62 49.83L22.38 50.13L28.5 50.3L33.58 50.66L34.11 50.61L34.25 50.33L34.37 47.27L34.33 40.06L37.18 39.94L43.98 39.81L44.23 39.67L44.38 39.36L44.41 29.74L44.27 22.93L44.1 22.44L43.82 22.3L40.74 22.26L32.24 22.42L28.16 22.58L24.08 22.82L17.28 22.77L16.83 22.81L16.66 22.93L16.61 23.25Z\" fill=\"#0A0A0A\" fill-rule=\"evenodd\"/><path d=\"M36.89 43.16L36.98 43.29L36.78 50.17L36.85 50.38L37.14 50.53L37.36 50.46L38.78 49.04L44.61 42.9L44.68 42.68L44.61 42.46L44.31 42.31L42.58 42.41L37.15 42.81L36.93 42.92Z\" fill=\"#0A0A0A\" fill-rule=\"evenodd\"/><path d=\"M26.22 4.78L25.85 5.44L25.64 6.51L25.68 7.54L25.89 8.6L26.27 9.55L26.82 10.49L27.53 11.31L28.35 11.92L29.03 12.21L30.09 12.44L31.1 12.49L32.17 12.34L33.12 11.99L34.06 11.45L34.87 10.75L35.46 9.93L35.88 8.93L36.12 7.89L36.19 6.87L36.07 5.79L35.79 4.81L35.47 4.13L35.01 3.54L34.2 2.93L33.21 2.47L32.22 2.2L31.47 2.14L30.39 2.29L29.11 2.77L27.85 3.44L27 4.01Z\" fill=\"#FF2E88\" fill-rule=\"evenodd\"/><path d=\"M19.88 4.43L19.8 4.67L19.88 4.92L21.06 5.83L22.41 6.54L22.71 6.54L22.96 6.36L23.06 6.07L22.96 5.78L22.3 5.27L20.36 4.27L20.09 4.27Z\" fill=\"#0A0A0A\" fill-rule=\"evenodd\"/><path d=\"M41.81 3.79L40.31 4.56L39.2 5.33L39.03 5.66L39.11 5.89L39.31 6.04L39.56 6.04L40.29 5.68L41.15 5.14L42.12 4.41L42.25 4.23L42.25 4.02L42.02 3.79Z\" fill=\"#0A0A0A\" fill-rule=\"evenodd\"/><path d=\"M23.28 14.23L22.06 15.29L21.1 16.38L21.03 16.59L21.18 16.89L21.39 16.96L21.61 16.89L22.81 15.83L23.77 14.72L23.77 14.48L23.52 14.23Z\" fill=\"#0A0A0A\" fill-rule=\"evenodd\"/><path d=\"M38.2 14.16L38.11 14.43L38.2 14.71L39.31 15.73L40.65 16.61L40.89 16.61L41.09 16.47L41.16 16.24L41.09 16.01L39.68 14.64L38.72 13.99L38.43 13.99Z\" fill=\"#0A0A0A\" fill-rule=\"evenodd\"/><path d=\"M23.06 28.34L22.54 28.77L21.88 29.5L20.74 31.51L20.24 32.97L20.27 33.19L20.52 33.54L20.93 33.67L21.34 33.54L22.33 32.32L23.47 30.65L24.21 30.02L24.61 29.92L25.02 30.03L25.55 30.42L25.94 30.93L26.46 31.82L27.85 33.56L28.06 33.66L28.51 33.66L28.87 33.4L28.98 33.19L28.98 32.74L28.36 30.85L27.46 29.41L26.75 28.69L26.19 28.3L25.59 28.01L24.94 27.87L24.61 27.84L23.96 27.93Z\" fill=\"#FFFDF8\" fill-rule=\"evenodd\"/><path d=\"M34.43 27.7L33.89 28.11L33.2 28.84L32.03 30.86L31.55 32.35L31.69 32.78L31.85 32.94L32.28 33.08L32.71 32.94L33.71 31.72L34.87 30.04L35.56 29.51L36.01 29.39L36.36 29.5L37.01 29.99L37.9 31.18L39.37 32.83L39.72 32.95L40.08 32.83L40.21 32.7L40.33 32.34L40.3 32.16L39.63 30.3L38.78 28.87L37.85 27.91L36.99 27.41L36.01 27.22L35.03 27.4Z\" fill=\"#FFFDF8\" fill-rule=\"evenodd\"/><path d=\"M26.33 37.77L26.33 38.12L26.41 38.27L27.17 39.4L28.02 40.3L29.1 40.94L29.74 41.12L30.34 41.18L30.94 41.12L31.59 40.93L32.71 40.28L33.36 39.58L34.23 38.12L34.34 37.78L34.32 37.61L34.11 37.32L33.77 37.21L33.6 37.24L31.4 39.05L30.73 39.38L30 39.47L29.31 39.26L28.94 39.04L27.04 37.41L26.69 37.41L26.41 37.61Z\" fill=\"#FFFDF8\" fill-rule=\"evenodd\"/></g>"],
  occhi: "<path d=\"M11.51 15.18L11.23 15.88L11.15 16.63L11.37 17.69L11.74 18.34L12.28 18.86L12.97 19.15L13.38 19.2L13.78 19.13L14.15 18.94L14.47 18.68L14.9 18.17L15.09 17.8L15.29 17.16L15.33 16.19L15.17 15.46L14.98 15.09L14.71 14.78L14.09 14.36L13.78 14.23L13.03 14.17L12.24 14.39L11.91 14.64Z\" fill=\"#FFFDF8\" fill-rule=\"evenodd\"/><ellipse cx=\"13.50\" cy=\"17.63\" rx=\"0.89\" ry=\"0.98\" fill=\"#0A0A0A\"/><path d=\"M17.24 15.03L16.9 15.69L16.78 16.43L16.86 17.18L17.22 17.84L18.05 18.55L18.73 18.87L19.22 18.92L19.55 18.85L19.91 18.64L20.64 17.82L20.95 17.14L21.05 16.74L21.08 16.4L20.92 15.7L20.4 14.75L19.87 14.23L19.52 14.03L19.13 13.95L18.73 14L18.05 14.31Z\" fill=\"#FFFDF8\" fill-rule=\"evenodd\"/><ellipse cx=\"19.20\" cy=\"17.28\" rx=\"0.89\" ry=\"0.98\" fill=\"#0A0A0A\"/>" };
const foglio = (k, cls = '') => { const v = FOGLIO[k]; return v ? `<svg class="fg ${cls}" viewBox="${v[0]}" aria-hidden="true">${v[1]}</svg>` : ''; };
const artOf = e => ART[e.art] || ART.panorama;
const heart = (on, cls = '') => `<span class="hrt ${on ? 'is-on' : ''} ${cls}" aria-hidden="true">${ART.cuorepieno || ''}${ART.cuore || ''}</span>`;
/* v46.14 · i tipi dentro le categorie, per chi attacca: [nome, disegno, hashtag]. Gli hashtag sono quelli degli eventi veri dove esistono (#concerto, #djset, #mostra…) */
const TIPI = {
  musica: [['Concerto', 'chitarra', 'concerto'], ['Dj set', 'cuffie', 'djset'], ['Elettronica', 'cuffie', 'elettronica'], ['Sound system', 'cassa', 'soundsystem'], ['Rock', 'chitarra', 'rock'], ['Rap', 'microfono', 'rap'], ['Jazz', 'tamburo', 'jazz'], ['Classica', 'pianoforte', 'classica'], ['Jam session', 'tamburo', 'jam'], ['Karaoke', 'microfono', 'karaoke'], ['Folk', 'nota', 'folk']],
  cultura: [['Mostra', 'tavolozza', 'mostra'], ['Teatro', 'teatro', 'teatro'], ['Cinema', 'cinema', 'cinema'], ['Libri', 'libro', 'libri'], ['Incontro', 'leggio', 'incontro'], ['Danza', 'danza', 'danza'], ['Laboratorio', 'forbici', 'laboratorio'], ['Visita', 'segnavia', 'visita']],
  feste: [['Festa', 'coriandoli', 'festa'], ['Sagra', 'spiedo', 'sagra'], ['Falò', 'fuoco', 'falo'], ['Mercatino', 'mercatino', 'mercatino'], ['Compleanno', 'palloncino', 'compleanno'], ['Fiaccolata', 'fiammella', 'fiaccolata']],
  cibo: [['Aperitivo', 'calice', 'aperitivo'], ['Birretta', 'birra', 'birretta'], ['Grigliata', 'spiedo', 'grigliata'], ['Cena', 'posate', 'cena'], ['Degustazione', 'calice', 'degustazione']],
  sport: [['Calcetto', 'pallone', 'calcetto'], ['Basket', 'basket', 'basket'], ['Giro in bici', 'bici', 'bici'], ['Corsa', 'passi', 'corsa'], ['Camminata', 'passi', 'camminata'], ['Skate', 'skate', 'skate'], ['Pattinaggio', 'pattino', 'pattinaggio'], ['Torneo', 'trofeo', 'torneo']],
  incontri: [['Due chiacchiere', 'fumetti', 'chiacchiere'], ['Giochi da tavolo', 'dado', 'giochi'], ['Carte', 'carte', 'carte'], ['Studio', 'libro', 'studio'], ['Scambio', 'mercatino', 'scambio']] };
const HSYM = {}; Object.values(TIPI).forEach(a => a.forEach(([, d, h]) => { HSYM['#' + h] = d; }));
const tipoDi = (cat, h) => (TIPI[cat] || []).find(x => x[2] === h) || null;
const symKey = e => { const g = e.user ? '' : (e.tag || '').toLowerCase().replace(/'/g, '’'); return isSagra(e) ? 'spiedo' : GSYM[g] || (e.user && HSYM[e.h]) || (TSYM.find(([r]) => r.test(e.t)) || [])[1] || GLATE[g] || CSYM[e.k || e.c] || 'nota'; };
const sym = e => e.c === 'poi' && !e.user ? artOf(e) : ART[symKey(e)] || ART.nota;
const csym = k => ART[CSYM[k]] || ART.nota;
const stamp = (e, cls = '', extra = '') => `<span class="stamp sh-${e.sh || 'tondo'} ${cls}" style="--pc:${e.col || '#151515'}">${artOf(e)}${extra}</span>`;
const PC = window.SF_POI_CATS || {}, LORE = window.SF_LORE || [];
/* curiosità e folklore senza un punto preciso: schede richiudibili, raggruppate per tipo, collegate ai posti dove si raccontano */
const LT = { creatura: 'Creature', fiaba: 'Fiabe', leggenda: 'Leggende', tradizione: 'Tradizioni', storia: 'Storie', lingua: 'Lingua', cibo: 'A tavola', natura: 'Natura' };
/* una sola fonte indipendente: se i testi letti sono più d'uno lo diciamo, altrimenti i due link sembrano smentire la scritta */
const V1 = a => (a || []).length > 1 ? 'testi della stessa origine, una sola fonte' : 'letto su una sola fonte';
const PNAME = Object.fromEntries((window.SF_POI || []).map(x => [x.id, x.t]));
const loreCard = x => `<details class="lore"><summary><h3>${esc(x.t)}</h3>${x.w ? `<span class="lore-w"><i class="ti ti-map-pin" aria-hidden="true"></i>${esc(x.w)}</span>` : ''}</summary><p>${esc(x.x)}</p>
  ${(x.pl || []).some(id => PNAME[id]) ? `<div class="lore-pl"><span>Sulla mappa:</span>${x.pl.filter(id => PNAME[id]).map(id => `<button type="button" data-poi="${esc(id)}">${esc(PNAME[id])}</button>`).join('')}</div>` : ''}
  <small>Fonti: ${(x.src || []).map(f => `<a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.n)}</a>`).join(' · ')}${x.v === 1 ? ` · <em>${V1(x.src)}</em>` : ''}</small></details>`;
const loreBlock = L => Object.keys(LT).map(k => { const g = L.filter(x => (LT[x.tp] ? x.tp : 'storia') === k); return g.length ? `<div class="group is-sub">${LT[k]} · ${g.length}</div>${g.map(loreCard).join('')}` : ''; }).join('');
const loreHit = t => { const n = t.trim().toLowerCase(); if (!n || n[0] === '#') return []; const F = find(n); return F.win || !F.toks.length ? [] : LORE.filter(x => { const txt = nrm(x.t + ' ' + x.x + ' ' + (x.w || '')); return F.toks.every(k => txt.includes(k)); }); };
const PLACES = (window.SF_POI || []).map(x => ({ id: x.id, c: 'poi', t: x.t, s: 0, e: Infinity, p: x.p, a: x.a || x.p, ll: [x.lon, x.lat], d: x.d, g: 0, tag: (PC[x.k] || {}).n || x.tag, art: x.art || (PC[x.k] || {}).art, pic: x.pic, srcs: x.src, own: true,
  pk: x.k, r: x.r || 2, fur: x.fur, st: x.st, wn: x.wn, nt: x.nt, web: x.web, v: x.v, fam: KFAM[x.k] || 'storia', sh: FAM[KFAM[x.k] || 'storia'].sh, col: FAM[KFAM[x.k] || 'storia'].col }));
if (PLACES.length) EVENTS.push(...PLACES);
/* v46.11: solo cose vere: le righe non vere rimaste in data.js non entrano mai, nemmeno se il deposito condiviso non risponde */
for (let i = EVENTS.length; i--;) if (EVENTS[i].demo) EVENTS.splice(i, 1);
const all = () => EVENTS.concat(cloud ? R.pins : mine).filter(e => e.e > Date.now());
const byId = id => all().find(e => e.id === id);
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const HALIAS = { '#perbambini': '#piccoli' };   // la sezione si chiama «Per i più piccoli» (Roberto, 22/12)
const hash = e => { const h = e.h || (e.tag && !e.user && e.c !== 'poi' ? '#' + slug(e.tag) : ''); return HALIAS[h] || h; };
const byHash = h => { q = q.trim().toLowerCase() === h ? '' : h; $('q').value = q; };
/* ---------- ricerca: senza accenti, più parole in qualsiasi ordine, parole di tempo («stasera»), errori di battitura, dintorni di un paese ---------- */
const STOP = new Set('di del della dei delle a al alla in il la le lo e da per con un una'.split(' '));
const wordsOf = t => nrm(t).split(/[^a-z0-9#]+/).filter(Boolean);
const IDX = new Map();
const ix = e => { let v = IDX.get(e.id); if (!v || v.t !== e.t) { const tit = wordsOf(e.t), lab = wordsOf([e.p, e.a || '', e.tag || '', hash(e), CATS[e.c].n, e.user || '', e.wn || '', e.kids ? 'bambini bimbi famiglie piccoli' : '', isSagra(e) ? 'sagra sagre chioschi' : '', ageOf(e), e.price && e.price[0] === 'f' ? 'gratis gratuito' : ''].join(' ')), body = ' ' + wordsOf([e.d || '', e.st || '', e.fur || ''].join(' ')).join(' ');
  v = { t: e.t, tit, lab, body, all: tit.join(' ') + ' ' + lab.join(' ') + body }; IDX.set(e.id, v); } return v; };
/* quanto è centrata una parola: 6-5 nel titolo, 4-3 in luogo, via, genere, 2-1 solo nel testo */
const tokScore = (v, t) => v.tit.includes(t) ? 6 : v.tit.some(w => w.startsWith(t)) ? 5 : v.lab.includes(t) ? 4 : v.lab.some(w => w.startsWith(t)) ? 3 : t.length >= 3 && v.body.includes(' ' + t) ? 2 : t.length >= 4 && v.all.includes(t) ? 1 : 0;
const wkd = n => { const o = (n - new Date().getDay() + 7) % 7; return [o ? day(o, 6) : Date.now(), day(o + 1, 6)]; };
const WHEN = { stasera: () => [Math.max(Date.now(), day(0, 18)), day(1, 6)], stanotte: () => [Math.max(Date.now(), day(0, 21)), day(1, 6)], oggi: () => [Date.now(), day(1, 6)], domani: () => [day(1, 6), day(2, 6)], dopodomani: () => [day(2, 6), day(3, 6)],
  weekend: () => { const g = new Date().getDay(); return g === 6 ? [Date.now(), day(2, 6)] : g === 0 ? [Date.now(), day(1, 6)] : [day(6 - g, 6), day(8 - g, 6)]; },
  domenica: () => wkd(0), lunedi: () => wkd(1), martedi: () => wkd(2), mercoledi: () => wkd(3), giovedi: () => wkd(4), venerdi: () => wkd(5), sabato: () => wkd(6) };
const WLAB = { stasera: 'Stasera, dalle 18', stanotte: 'Stanotte', oggi: 'Oggi', domani: 'Domani', dopodomani: 'Dopodomani', weekend: 'Nel fine settimana', domenica: 'Domenica', lunedi: 'Lunedì', martedi: 'Martedì', mercoledi: 'Mercoledì', giovedi: 'Giovedì', venerdi: 'Venerdì', sabato: 'Sabato' };
function parseQ(raw) { let win = null, wl = '', toks = [];
  wordsOf(nrm(raw).replace(/fine\s+settimana/g, 'weekend')).forEach(w => { if (WHEN[w] && !win) { win = WHEN[w](); wl = w; } else toks.push(w); });
  const keep = toks.filter(w => !STOP.has(w)); return { toks: keep.length ? keep : toks, win, wl }; }
/* distanza tra due parole contando anche lo scambio di due lettere vicine; si ferma appena supera max */
const dl = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) { let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); cur[j] = v; if (v < lo) lo = v; }
    if (lo > max) return max + 1; p2 = p1; p1 = cur; }
  return p1[b.length]; };
let VOC = null, vocN = -1;
const vocab = items => { if (VOC && vocN === items.length) return VOC; VOC = new Map(); vocN = items.length; const add = w => { if (w.length >= 4 && !/^[0-9#]/.test(w)) VOC.set(w, (VOC.get(w) || 0) + 1); };
  items.forEach(e => { const v = ix(e); v.tit.forEach(add); v.lab.forEach(add); }); TW.forEach(t => wordsOf(t[0]).forEach(add)); return VOC; };
const guess = (t, items) => { if (t.length < 4 || t[0] === '#') return ''; const max = t.length <= 5 ? 1 : 2; let best = '', bd = 9, bf = 0;
  vocab(items).forEach((f, w) => { if (w === t) return; let d = dl(t, w, max); if (d > max && w.length > t.length && t.length >= 5 && dl(t, w.slice(0, t.length), 1) <= 1) d = max;
    if (d <= max && (d < bd || (d === bd && f > bf))) { best = w; bd = d; bf = f; } }); return best; };
const TKEY = TW.map(t => wordsOf(t[0]).filter(w => !STOP.has(w)).join(' '));
let FC = { k: '', v: null };
function find(raw) {
  const items = all(), k = raw + '|' + items.length + '|' + Math.floor(Date.now() / 6e4);
  if (FC.k === k) return FC.v;
  let { toks, win, wl } = parseQ(raw), fix = '';
  const run = tk => { const m = new Map(); items.forEach(e => { if (win && !(isFinite(e.e) && e.s < win[1] && e.e > win[0])) return; let lo = 9; for (const t of tk) { const sc = tokScore(ix(e), t); if (!sc) return; if (sc < lo) lo = sc; } m.set(e.id, tk.length ? lo : 4); }); return m; };
  let m = run(toks);
  if (!m.size && toks.length) { const tries = [toks.map(t => items.some(e => tokScore(ix(e), t)) ? t : guess(t, items) || t)];
    toks.forEach((t, i) => { const g = guess(t, items); if (g) tries.push(toks.map((x, n) => n === i ? g : x)); });
    for (const alt of tries) { if (alt.join(' ') === toks.join(' ')) continue; const m2 = run(alt); if (m2.size) { m = m2; fix = alt.join(' '); toks = alt; break; } } }
  /* posti: se ce ne sono di centrati, quelli che nominano la parola solo nel racconto si tolgono */
  if (items.some(e => !isFinite(e.e) && m.get(e.id) >= 3)) items.forEach(e => { if (!isFinite(e.e) && m.get(e.id) < 3) m.delete(e.id); });
  /* se hai scritto un paese, anche gli eventi veri entro 12 km */
  const around = new Set(), j = toks.join(' '); let town = null;
  if (!win && j.length >= 4 && j[0] !== '#') { const i = TKEY.indexOf(j), c = TKEY.map((x, n) => x.startsWith(j) ? n : -1).filter(n => n >= 0); town = i >= 0 ? TW[i] : c.length === 1 ? TW[c[0]] : null; }
  if (town) items.forEach(e => { if (isFinite(e.e) && !e.user && !m.has(e.id) && dist(e.ll, [town[2], town[3]]) <= 12) { m.set(e.id, 1); around.add(e.id); } });
  return (FC = { k, v: { m, fix, town, around, wl, win, toks } }).v;
}
function visible() {
  const [a, b] = range(), needle = q.trim().toLowerCase(), F = needle ? find(needle) : null;
  if (kidsPage()) return all().filter(e => SPEC[only].is(e) && isFinite(e.e) && (kidsAge == null || only !== 'kids' || ageHit(e)) && (!kidsFree || (e.price && e.price[0] === 'f'))).sort((x, y) => x.s - y.s);
  return all().filter(e => (SPEC[only] ? SPEC[only].is(e) : cats.has(e.c)) && (F ? F.m.has(e.id) : !isFinite(e.e) || (e.s < b && e.e > a && (when !== 'later' || e.s >= a))))
    .sort((x, y) => (isLive(y) - isLive(x)) || (star(y) - star(x)) || (isFinite(y.e) - isFinite(x.e)) || (tier(y) - tier(x)) || x.s - y.s);
}
const star = e => e.c === 'musica' || e.c === 'cultura';
const roadKm = ll => dist(ll) * 1.3;
const trip = e => { const k = roadKm(e.ll); if (k < 1.5) return 'circa ' + Math.max(2, Math.round(k * 12)) + ' min a piedi';
  const m = Math.round((k / (k > 25 ? 65 : 40)) * 60 / 5) * 5 || 5; return 'circa ' + (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min') + ' in auto'; };
/* il link alla scheda esiste solo sul sito vero, aperto a tutta pagina: dentro un riquadro (anteprima) l'indirizzo non si può passare */
/* v40 · anche un pin attaccato da una persona ha il suo indirizzo, purché stia sulla bacheca di tutti: lì il suo id lo dà il server.
   Un pin che vive solo su questo dispositivo (prototipo, o i primi istanti prima che il server risponda) un link non ce l'ha */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hasLink = e => !e.user || (!!cloud && UUID.test(e.id));
const shareUrl = e => { let top = false; try { top = window.top === window.self; } catch (err) {} return top && location.protocol.startsWith('http') && hasLink(e) ? location.origin + location.pathname + '#' + encodeURIComponent(e.id) : ''; };
/* v40 · far girare l'app: il messaggio già pronto e il link al sito, con la condivisione del telefono oppure copiato.
   Il link esiste solo sul sito vero aperto a tutta pagina: nell'anteprima si copia il solo messaggio e lo si dice */
const appUrl = () => { let top = false; try { top = window.top === window.self; } catch (err) {} return top && location.protocol.startsWith('http') ? location.origin + location.pathname : ''; };
const PASSA = 'Mandi! Guarda sfuei, la nostra mappa del Friuli: concerti, sagre e posti da vedere, giorno per giorno. Puoi attaccarci anche le tue cose.';
const gira = () => { store.set('giraFatto', Date.now()); const url = appUrl();
  const copy = () => (navigator.clipboard?.writeText(url ? PASSA + '\n' + url : PASSA) ?? Promise.reject()).then(() => toast(url ? 'Messaggio copiato, con il link: incollalo dove vuoi.' : 'Messaggio copiato. Il link c’è solo sul sito vero, non in questa anteprima.'), () => toast('Copia non riuscita su questo dispositivo.'));
  if (url && navigator.share) navigator.share({ title: 'sfuei · la nostra mappa', text: PASSA, url }).catch(err => { if (err && err.name !== 'AbortError') copy(); }); else copy(); };
/* v44 · far girare sfuei: le strade si vedono una per una. WhatsApp e Telegram aprono l'app col messaggio già scritto;
   «Copia il link» lo mette negli appunti; «Altre app» è il foglio del telefono, dove c'è */
const copiaTesto = t => (navigator.clipboard?.writeText(t) ?? Promise.reject()).catch(() => new Promise((si, no) => { const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.append(a); a.select(); let fatto = false; try { fatto = document.execCommand('copy'); } catch (err) {} a.remove(); fatto ? si() : no(); }));   /* dove gli appunti nuovi non rispondono, la strada vecchia */
const giraCopia = () => { store.set('giraFatto', Date.now()); const url = appUrl();
  copiaTesto(url ? PASSA + '\n' + url : PASSA).then(() => toast(url ? 'Copiato, con il link: incollalo dove vuoi.' : 'Messaggio copiato. Il link c’è solo sul sito vero, non in questa anteprima.'), () => toast('Copia non riuscita su questo dispositivo.')); };
const giraOpz = () => { const url = appUrl(), msg = encodeURIComponent(PASSA + (url ? '\n' + url : ''));
  const v = (k, ic, n, href) => url ? `<a class="sf-btn gira-o is-${k}" data-gira="${k}" href="${href}" target="_blank" rel="noopener"><i class="ti ti-${ic}" aria-hidden="true"></i>${n}</a>` : `<button type="button" class="sf-btn gira-o is-${k}" data-gira="${k}"><i class="ti ti-${ic}" aria-hidden="true"></i>${n}</button>`;
  return v('wa', 'brand-whatsapp', 'WhatsApp', 'https://wa.me/?text=' + msg) + v('tg', 'brand-telegram', 'Telegram', 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(PASSA))
    + '<button type="button" class="sf-btn gira-o is-copia" data-gira="copia"><i class="ti ti-copy" aria-hidden="true"></i>Copia il link</button>'
    + (url && navigator.share ? '<button type="button" class="sf-btn gira-o is-altro" data-gira="altro"><i class="ti ti-dots" aria-hidden="true"></i>Altre app</button>' : ''); };
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-gira]'); if (!b) return; const k = b.dataset.gira;
  if (k === 'copia') return giraCopia(); if (k === 'altro') return gira(); store.set('giraFatto', Date.now());
  if (!appUrl()) { ev.preventDefault(); toast('In questa anteprima non c’è un link da mandare. Sul sito vero da qui si apre ' + (k === 'wa' ? 'WhatsApp' : 'Telegram') + '.', 4500); } });
const gmaps = e => 'https://www.google.com/maps/dir/?api=1&destination=' + e.ll[1] + ',' + e.ll[0];
const osm = e => 'https://www.openstreetmap.org/?mlat=' + e.ll[1] + '&mlon=' + e.ll[0] + '#map=17/' + e.ll[1] + '/' + e.ll[0];
const PR = { f: ['gift', 'Gratis'], p: ['ticket', 'A pagamento'], s: ['ticket-off', 'Tutto esaurito'] };
/* fascia d'età: solo se la fonte la scrive. Campo eta: "3-8", "3+", "0-3", "fino a 5", "18-36 mesi", [3, 8] oppure 6 */
const fromAge = n => n === 1 ? 'da 1 anno' : (n === 8 || n === 11 ? 'dagli ' : 'dai ') + n + ' anni';
const ageOf = e => { let v = e.eta; if (v == null || v === '') return ''; if (Array.isArray(v)) v = v[1] == null ? v[0] + '+' : v[0] + '-' + v[1];
  v = String(v).trim().slice(0, 24).replace(/\s*[–—-]\s*/g, '-').replace(/\s*anni$/i, ''); let m;
  return (m = /^(\d{1,2})-(\d{1,2})$/.exec(v)) ? (+m[1] >= +m[2] ? fromAge(+m[1]) : `${+m[1]}-${+m[2]} anni`) : (m = /^(?:da |dai |dagli )?(\d{1,2})\s*(?:\+|in su)?$/i.exec(v)) ? fromAge(+m[1])
    : (m = /^fino a (\d{1,2})$/i.exec(v)) ? `fino a ${+m[1]} anni` : /\d/.test(v) ? v.toLowerCase() : ''; };
const kid = (e, long) => { const a = esc(ageOf(e)); return e.kids ? `<span class="price kid">${ART.palloncino}${long ? 'Per i più piccoli' + (a ? ' · ' + a : '') : a || 'Piccoli'}</span>` : a ? `<span class="price age">${long ? 'Età: ' : ''}${a}</span>` : ''; };
/* la stessa età come intervallo in anni, per il filtro della pagina «Per i più piccoli» */
const AGES = [['0-3', 0, 3, 'da 0 a 3 anni'], ['4-6', 4, 6, 'da 4 a 6 anni'], ['7-10', 7, 10, 'da 7 a 10 anni'], ['11+', 11, 99, 'dagli 11 anni in su']];
const ageRange = e => { const a = ageOf(e); if (!a) return null; const k = /mes/i.test(a) ? 1 / 12 : 1; let m;
  return (m = /^(\d+)-(\d+)/.exec(a)) ? [m[1] * k, m[2] * k] : (m = /^fino a (\d+)/.exec(a)) ? [0, m[1] * k] : (m = /(\d+)/.exec(a)) ? [m[1] * k, 99] : null; };
const ageHit = e => { const r = ageRange(e), b = AGES[kidsAge]; return !!r && r[0] <= b[2] && r[1] >= b[1]; };
const ageNote = () => { if (kidsAge == null) return ''; const k = all().filter(e => e.kids && isFinite(e.e) && !ageRange(e) && (!kidsFree || (e.price && e.price[0] === 'f'))).length;
  return k ? (k === 1 ? ' Un’altra non dice l’età' : ` Altre ${k} non dicono l’età`) + ': togli l’età per vederle.' : ''; };
const agesRow = () => `<div class="ages" role="group" aria-label="Quanti anni ha"><small>quanti anni ha?</small>${AGES.map((a, i) => `<button class="nearbtn agebtn" data-a="${i}" aria-pressed="${kidsAge === i}" aria-label="${a[3]}">${a[0]}</button>`).join('')}</div>`;
const sagraTag = e => isSagra(e) ? `<span class="price sagra">${ART.spiedo}Sagra</span>` : '';
const price = (e, long) => e.price ? `<span class="price ${e.price[0]}"><i class="ti ti-${PR[e.price[0]][0]}" aria-hidden="true"></i>${PR[e.price[0]][1]}${long && e.price[1] ? ' · ' + esc(e.price[1]) : ''}</span>`
  : long && !e.user && isFinite(e.e) ? '<span class="price"><i class="ti ti-help" aria-hidden="true"></i>Prezzo non indicato</span>' : '';
const count = e => cloud ? (R.go[e.id] || 0) : going.includes(e.id) ? 1 : 0;
const notes = id => cloud ? (R.notes[id] || []) : (myNotes[id] || []);
const me = () => nick.trim() || 'tu';
/* v41 · entrare con Google: c'è solo dove il sito lo offre. dentro() = questa persona è entrata (non è un ospite anonimo).
   La foto profilo (myFace, un percorso nel deposito) la sceglie la persona: quella di Google non si usa mai */
const conGoogle = () => !!(cloud && cloud.login && cloud.who);
const dentro = () => { try { const w = conGoogle() && cloud.who(); return !!w && w.anon === false; } catch (err) { return false; } };
let myFace = store.get('face', null);
const face = (p, cls = '') => { const u = p && cloud && cloud.avatarUrl ? cloud.avatarUrl(p) : ''; return u ? `<img class="face ${cls}" src="${esc(u)}" alt="" loading="lazy" decoding="async">` : ''; };
document.addEventListener('error', ev => { if (ev.target && ev.target.classList && ev.target.classList.contains('face')) ev.target.remove(); }, true);   /* una foto che non si carica sparisce, resta il soprannome */
/* v46.7 · pulsante ufficiale di Google: lo disegna Google dentro el (cloud.googleButton). riserva = il nostro pulsante, torna se Google non arriva */
/* v46.13: spento. Si entra col giro classico (cloud.login): niente finestrella, niente script di Google scaricato */
const GIS = false;
const gmonta = (el, riserva, keep, senza) => { if (!GIS || !el || !cloud || !cloud.googleButton) return false;
  const esito = ok => { if (!el.isConnected) return; el.classList.remove('is-wait'); el.hidden = !ok; if (riserva) riserva.hidden = !!ok; if (!ok && senza) senza(); };
  el.hidden = false; el.classList.add('is-wait'); if (riserva) riserva.hidden = true;
  let scaduto = false, risposto = false; const t = setTimeout(() => { if (!risposto) { scaduto = true; esito(false); } }, 6000);
  Promise.resolve().then(() => cloud.googleButton(el, { keep, width: Math.max(200, Math.min(400, Math.round(el.clientWidth) || 300)) })).then(ok => !!ok, err => { console.warn(err); return false; })
    .then(ok => { risposto = true; clearTimeout(t); if (ok) esito(true); else if (!scaduto) esito(false); });
  return true; };
const entra = keep => { toast('Ti porto su Google…', 6000); Promise.resolve().then(() => cloud.login(keep)).catch(err => { console.warn(err); toast('Non riesco ad aprire Google: riprova tra poco.'); }); };

/* ---------- bacheca condivisa ---------- */
const fail = err => { console.warn(err); toast(err?.status === 422 || /anonymous/i.test(err?.message || '') ? 'Accesso non ancora attivo: riprova tra poco.' : 'Non riesco a salvare: controlla la connessione.'); return sync(); };
/* v38 · soprannome chiesto sul posto (rimedio nato sul sito il 23/12, commit c383dbd del repo): prima chi non aveva un soprannome
   veniva portato nel Profilo e il modulo già scritto andava perso. Ora il modulo o il tasto da cui si è partiti resta com'è
   e riparte da solo appena il soprannome è salvato. */
const needNick = () => { if (!cloud || nick.trim()) return false; if ($('nickAsk')) return true;
  const ev = window.event, form = ev?.type === 'submit' ? ev.target : null, btn = form ? null : ev?.target?.closest?.('button'), fid = form?.id, bid = btn?.id;
  const w = document.createElement('div'); w.id = 'nickAsk'; w.className = 'nick-ask'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'nickAskT');
  w.innerHTML = `<form class="sf-form nick-ask__card" novalidate><h2 class="sf-title" id="nickAskT">Come ti chiami?</h2><p class="sf-small">Scegli un soprannome: è la firma su quello che attacchi e scrivi. Lo scegli una volta sola.</p><label class="sf-field"><span>Soprannome</span><input class="sf-input" id="nickQ" maxlength="20" placeholder="Es. marta.ud" autocapitalize="none" autocomplete="nickname" enterkeyhint="done"><span class="sf-err" id="nickQErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scrivi un soprannome.</span></label><button class="sf-btn sf-btn--primary sf-btn--block" type="submit">Salva e continua</button><button class="sf-btn sf-btn--ghost sf-btn--block" type="button" id="nickNo">Annulla</button></form>`;
  document.body.appendChild(w);
  const shut = () => w.remove();
  w.onclick = e2 => { if (e2.target === w) shut(); }; w.querySelector('#nickNo').onclick = shut;
  w.addEventListener('keydown', e2 => { if (e2.key === 'Escape') { e2.stopPropagation(); shut(); } });
  w.firstElementChild.onsubmit = e2 => { e2.preventDefault(); e2.stopPropagation(); const v = $('nickQ').value.trim().replace(/^@/, '').slice(0, 24);
    if (!v) { $('nickQErr').hidden = false; $('nickQ').focus(); return; }
    nick = v; store.set('nick', nick); shut();
    cloud.nick(nick).then(() => { toast('Mandi @' + nick + '!'); const f = form?.isConnected ? form : fid && $(fid), b = btn?.isConnected ? btn : bid && $(bid);
      /* requestSubmit manca nei Safari più vecchi: lì si preme il tasto d'invio del modulo */
      if (f) { if (f.requestSubmit) f.requestSubmit(); else (f.querySelector('[type="submit"]') || f.querySelector('button'))?.click(); } else if (b) b.click(); else sync(); }, fail); };
  setTimeout(() => $('nickQ')?.focus(), 50); return true; };
let boardOk; const boardReady = new Promise(r => { boardOk = r; });   /* v40 · risolta alla prima lettura della bacheca, riuscita o no */
async function sync() {
  if (!cloud) return boardOk();
  try {
    const [d, pv] = await Promise.all([cloud.pull(), cloud.placeVotes ? cloud.placeVotes().catch(() => null) : null]), uid = cloud.uid();
    R.pins = d.pins.map(r => ({ id: r.id, c: 'utenti', k: r.kind, user: r.profiles?.nick || 'qualcuno', mine: r.author === uid, t: r.title, s: +new Date(r.starts_at), e: +new Date(r.ends_at),
      p: r.place || 'Punto sulla mappa', a: r.address || '', tag: r.kind === 'poi' ? 'Posto' : CATS[r.kind].n, ll: [r.lon, r.lat], d: r.descr || '', g: 0, h: r.tag || '', uf: r.profiles?.photo || null, photo: r.photo || null, ...(r.photo && cloud.photoUrl ? { ph: cloud.photoUrl(r.photo) } : {}) }));
    /* voti ai posti: il conto è di tutti, il mio voto arriva dal server */
    if (pv) { R.pv = {}; const my = {}; pv.forEach(v => { const o = (R.pv[v.place] ||= { up: 0, dn: 0 }); v.v > 0 ? o.up++ : o.dn++; if (v.who === uid) my[v.place] = v.v; });
      /* i voti dati prima che la mappa fosse condivisa salgono una volta sola */
      if (!store.get('pvSent', false)) { store.set('pvSent', true); Object.entries(pvotes).slice(0, 60).forEach(([k, v]) => { if (!my[k] && (v === 1 || v === -1) && byId(k)) { my[k] = v; const o = (R.pv[k] ||= { up: 0, dn: 0 }); v > 0 ? o.up++ : o.dn++; cloud.votePlace(k, v).catch(() => {}); } }); }
      pvotes = my; store.set('pvotes', pvotes); }
    R.go = {}; R.mine = new Set(); d.goings.forEach(g => { R.go[g.target] = (R.go[g.target] || 0) + 1; if (g.who === uid) R.mine.add(g.target); });
    going = [...R.mine]; store.set('going', going);
    R.notes = {}; d.notes.forEach(n => (R.notes[n.target] ||= []).push({ u: n.profiles?.nick || 'qualcuno', t: n.body, f: n.profiles?.photo || null }));
    R.still = {}; still = []; d.stills.forEach(x => { if (x.yes) R.still[x.pin] = (R.still[x.pin] || 0) + 1; if (x.yes && x.who === uid) still.push(x.pin); });
    R.marks = (d.marks || []).map(m => { const vs = (d.mark_votes || []).filter(v => v.mark === m.id);
      return { id: m.id, t: m.body, ll: [m.lon, m.lat], u: m.profiles?.nick || 'qualcuno', uf: m.profiles?.photo || null, mine: m.author === uid, at: +new Date(m.created_at), up: vs.filter(v => v.v > 0).length, dn: vs.filter(v => v.v < 0).length, my: vs.find(v => v.who === uid)?.v || 0 }; });
    drawMarks();
    R.ok = true; boardOk();
    if (selected && $('fatto') && byId(selected)) render(); else
    if (selected && $('sayT') && !$('sayT').value && document.activeElement !== $('sayT') && byId(selected)) open(selected, false); else if (!selected || !byId(selected)) render();
  } catch (err) { console.warn(err); boardOk(); }
}

/* ---------- filtri ---------- */
function drawDays() {
  const d0 = new Date();
  const on = w => !(SPEC[only] && kidsAll) && when === w;
  $('days').innerHTML = `<button class="now ${on('now') ? 'is-on' : ''}" data-w="now" aria-label="Adesso: solo quello che è in corso"><span>Ora</span><b><i class="live-dot" aria-hidden="true"></i></b></button>` +
    [0, 1, 2, 3, 4, 5, 6].map(o => { const d = new Date(d0); d.setDate(d.getDate() + o); const n = o === 0 ? 'Oggi' : GG[d.getDay()];
      return `<button data-w="${o}" class="${on(o) ? 'is-on' : ''}" aria-label="${o === 1 ? 'Domani, ' : ''}${n} ${d.getDate()}"><span>${n}</span><b>${d.getDate()}</b></button>`; }).join('') +
    (d => { d.setDate(d.getDate() + 7); return `<button class="later ${on('later') ? 'is-on' : ''}" data-w="later" aria-label="Più avanti: dal ${d.getDate()} ${MESI[d.getMonth()]} in poi"><span>poi</span><b>→</b></button>`; })(new Date(d0));
}
$('days').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (SPEC[only]) kidsAll = false; when = b.dataset.w === 'now' || b.dataset.w === 'later' ? b.dataset.w : +b.dataset.w; drawDays(); render(); listTop();
  if (!only && !q.trim() && view === 'map' && !visible().some(e => isFinite(e.e))) { const nx = nextDay(); if (nx) toast(`${when === 'now' ? 'Adesso niente in corso' : when === 'later' ? 'Più avanti ancora niente' : 'Per questo giorno ancora niente'}. ${nx.o === 'later' ? 'Guarda più avanti.' : 'Il primo è ' + nx.n + '.'}`); } };
let sagreOn = false;   // il cartellino «Sagre» è in vista?
function drawCats() {
  const chip = (k, i, n) => `<button class="sf-chip c-${k} ${!only || only === k ? 'is-on' : ''}" data-c="${k}" aria-pressed="${only === k}">${csym(k)}${n}</button>`;
  $('cats').innerHTML = (only ? '<button class="sf-chip all" data-c=""><i class="ti ti-x" aria-hidden="true"></i>Tutte</button>' : '') +
    Object.entries(CATS).filter(([k]) => k !== 'utenti').map(([k, c]) => chip(k, c.i, c.n)).join('') + chip('note', 'note', 'Note') + chip('utenti', CATS.utenti.i, CATS.utenti.n) +   /* v46.9 · posti e note insieme, poi la riga delle persone e delle pillole */
    ((sagreOn = hasSagre()) || only === 'sagre' ? `<button class="sf-chip c-sagre is-special ${!only || only === 'sagre' ? 'is-on' : ''}" data-c="sagre" aria-pressed="${only === 'sagre'}">${ART.spiedo}Sagre</button>` : '') +
    `<button class="sf-chip c-kids is-special ${!only || only === 'kids' ? 'is-on' : ''}" data-c="kids" aria-pressed="${only === 'kids'}">${ART.palloncino}Per i più piccoli</button>`;
}
const setOnly = k => { only = k || null; kidsAll = true; kidsFree = false; kidsAge = null; cats = new Set(only ? [only] : ALLC); drawCats(); drawDays(); if (only && only !== 'note') closeMark(); render();
  if (only) $('cats').querySelector(`[data-c="${only}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); else $('cats').scrollLeft = 0;
  if (only && only !== 'note' && !visible().length) { const nx = nextDay(); if (only === 'utenti' && !nx) return; toast(`Niente in “${SPEC[only] ? SPEC[only].n : CATS[only].n}” ${when === 'now' ? 'adesso' : when === 'later' ? 'più avanti' : 'per questo giorno'}${nx ? (nx.o === 'later' ? '. Qualcosa c’è più avanti.' : '. Il primo è ' + nx.n + '.') : ': prova un altro giorno.'}`); } };
const nextDay = () => { if (only === 'note' || only === 'poi' || q.trim() || kidsPage()) return null; const keep = when;
  for (const o of (typeof keep === 'number' ? [0, 1, 2, 3, 4, 5, 6].map(i => (keep + 1 + i) % 7) : [0, 1, 2, 3, 4, 5, 6])) { if (o === keep) continue; when = o; const hit = visible().some(e => isFinite(e.e)); if (hit) { when = keep; const d = new Date(); d.setDate(d.getDate() + o); return { o, n: o === 0 ? 'oggi' : o === 1 ? 'domani' : GGL[d.getDay()] + ' ' + d.getDate() }; } }
  if (keep !== 'later') { when = 'later'; const hit = visible().some(e => isFinite(e.e)); when = keep; if (hit) return { o: 'later', n: 'più avanti' }; }
  when = keep; return null; };
const showCat = k => { if (!cats.has(k)) setOnly(null); };
$('cats').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const k = b.dataset.c; setOnly(!k || only === k ? null : k); listTop(); };
drawCats();
$('q').value = q;
/* v40 · mentre si sceglie il posto la ricerca cerca paesi e posti e sposta la mappa: gli eventi restano come sono */
$('q').oninput = () => { if ($('place').classList.contains('is-on')) return doveCerca($('q').value); q = $('q').value; render(); listTop(); };
$('q').addEventListener('keydown', ev => { if (ev.key === 'Enter' && $('place').classList.contains('is-on')) { ev.preventDefault(); doveInvio(); } });

/* ---------- mappa ---------- */
const base = new URL('.', location.href).href;
/* Le tessere della mappa (OpenStreetMap, ridotte ai soli strati usati) sono impacchettate in pochi file
   map/*.json: chiave "z/x/y", valore tessera gzip in base64. Nell'app vera arriveranno da un server di mappe. */
/* v44.1 · un pacchetto che non arriva si richiede altre due volte, e se fallisce non resta in memoria come fallito */
const getJson = (u, n = 0) => fetch(base + u).then(r => r.ok ? r.json() : Promise.reject(new Error('map ' + r.status))).catch(err => n < 2 ? new Promise(r => setTimeout(r, 1200 * (n + 1))).then(() => getJson(u, n + 1)) : Promise.reject(err));
const packs = {}, getPack = k => packs[k] ||= getJson('map/' + k + '.json').catch(err => { delete packs[k]; throw err; });
const tileIndex = window.SF_LIVE ? Promise.resolve({}) : getJson('map/index.json');   /* sul sito vero le tessere le dà live.js */
tileIndex.catch(() => {});
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
maplibregl.addProtocol('sf', async p => {
  const path = p.url.slice(5);
  if (path.startsWith('fonts/')) { const g = (await getPack('fonts'))[path.slice(6, -4)]; return { data: g ? bytes(g).buffer : new ArrayBuffer(0) }; }
  const key = path.slice(6, -4), k = (await tileIndex)[key];
  if (!k) return { data: new ArrayBuffer(0) };
  const stream = new Blob([bytes((await getPack(k))[key])]).stream().pipeThrough(new DecompressionStream('gzip'));
  return { data: await new Response(stream).arrayBuffer() };
});
/* mappa come foglio stampato: carta, inchiostro, due colori piatti e retini */
/* i colori della mappa: quelli del foglio stampato. Una variabile CSS li può cambiare (--map-paper, --map-water...); muro, acido e rosa seguono i colori dell'app */
const cssv = (k, d) => getComputedStyle(document.documentElement).getPropertyValue(k).trim() || d;
const PAL = { paper: cssv('--foglio-paper', '#E9E2CE'), white: cssv('--foglio-white', '#FBF8EE'), ink: '#151515', soft: '#5E5A50', pale: '#9A9483', water: cssv('--foglio-water', '#8FB6EF'), waterInk: cssv('--foglio-water-ink', '#3F6FD8'), wood: cssv('--foglio-wood', '#D2E0B5'), woodInk: cssv('--foglio-wood-ink', '#3F9A63'), built: cssv('--foglio-built', '#DDD3B8'), rock: cssv('--foglio-rock', '#DAD5C5'), wall: cssv('--wall', '#B9C8E0'), acid: cssv('--acid', '#D4FF00'), hot: cssv('--hot', '#FF2E88') };
const PAT = {
  'p-paper': (c, s) => { c.fillStyle = PAL.paper; c.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { c.fillStyle = i % 3 ? 'rgba(60,50,20,.05)' : 'rgba(255,255,255,.16)'; c.fillRect(Math.random() * s, Math.random() * s, Math.random() < .2 ? 1.5 : .8, .8); } },
  'p-wood': (c, s) => { c.fillStyle = PAL.woodInk; [[2, 2], [8, 8]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 1.15, 0, 7); c.fill(); }); }
};
const pat = id => { const s = id === 'p-paper' ? 128 : 12, cv = document.createElement('canvas'); cv.width = cv.height = s * 2; const c = cv.getContext('2d'); c.scale(2, 2); PAT[id](c, s);
  return { width: s * 2, height: s * 2, data: new Uint8Array(c.getImageData(0, 0, s * 2, s * 2).data.buffer) }; };
/* la cartina illustrata: i segni disegnati a mano stanno in carta.js (SF_CARTA: nome → tracciato su una griglia). Qui si dice con che colore e quanto forte.
   r-… sono retini che si ripetono, gli altri sono disegnini singoli. Se carta.js manca la mappa resta senza segni ma funziona. */
const CARTA = window.SF_CARTA || {};
const MANO = { 'm-tetti': ['r-tetti', PAL.soft, .5], 'm-case': ['r-case', PAL.ink, .6], 'm-campi': ['r-campi', '#A08B55', .5], 'm-erba': ['r-erba', PAL.woodInk, .5], 'm-macchia': ['r-macchia', '#75803F', .65],
  'm-vigna': ['r-vigna', '#99608A', .7], 'm-sabbia': ['r-sabbia', '#A08B55', .8], 'm-palude': ['r-palude', PAL.waterInk, .6], 'm-onde': ['r-onde', PAL.waterInk, .7], 'm-sassi': ['r-sassi', PAL.pale, .8],
  'm-cima1': ['cima1', PAL.soft, 1], 'm-cima2': ['cima2', PAL.soft, 1], 'm-cima3': ['cima3', PAL.soft, 1],
  'm-borgo1': ['borgo1', PAL.ink, 1], 'm-borgo2': ['borgo2', PAL.ink, 1], 'm-borgo3': ['borgo3', PAL.ink, 1], 'm-citta': ['citta', PAL.ink, 1] };
const mano = id => { const [name, color, alpha] = MANO[id], a = CARTA[name]; if (!a) return null;
  const w = Math.ceil(a.w), h = Math.ceil(a.h), cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2;
  const c = cv.getContext('2d'); c.scale(2, 2); c.fillStyle = color; c.globalAlpha = alpha; c.fill(new Path2D(a.d), 'evenodd');
  return { width: cv.width, height: cv.height, data: new Uint8Array(c.getImageData(0, 0, cv.width, cv.height).data.buffer) }; };
const W = (a, b, c, d) => ['interpolate', ['exponential', 1.5], ['zoom'], a, b, c, d];
const cls = (...a) => ['in', ['get', 'class'], ['literal', a]], sub = (...a) => ['in', ['get', 'subclass'], ['literal', a]];
const road = (id, cls, color, w, minzoom = 6) => ({ id, type: 'line', source: 'o', 'source-layer': 'transportation', minzoom,
  filter: ['in', ['get', 'class'], ['literal', cls]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': w } });
const label = (id, kinds, minzoom, size, color, font = 'Caveat', more = {}) => ({ id, type: 'symbol', source: 'o', 'source-layer': 'place', minzoom,
  filter: cls(...kinds),
  layout: { 'text-field': ['get', 'name'], 'text-font': [font], 'text-size': size, 'text-max-width': 6.5, 'text-line-height': 0.95, 'symbol-sort-key': ['get', 'rank'], 'text-padding': 6, ...more },
  paint: { 'text-color': color, 'text-halo-color': PAL.paper, 'text-halo-width': 1.7 } });
/* il gruppetto di case sta sopra il nome; da vicino sparisce e restano le casette del retino */
const CASE = { 'icon-anchor': 'bottom', 'text-anchor': 'top', 'text-offset': [0, 0.02] };
/* v37: il nome sta sotto le casette; se lì c'è un evento o un timbro prova a destra, a sinistra, poi sopra. Le casette possono mancare, il nome no */
/* gli scarti sono in altezze di lettera e contano il timbro di un posto (27 px, sta 8 px sopra il punto): di lato vuol dire di fianco al timbro, sopra vuol dire sopra il timbro */
const GIRA = { 'icon-anchor': 'bottom', 'text-variable-anchor-offset': ['top', [0, 0.25], 'left', [1.7, -1.0], 'right', [-1.7, -1.0], 'top-left', [1.3, 0.3], 'top-right', [-1.3, 0.3], 'bottom', [0, -3.0]], 'text-justify': 'auto', 'icon-optional': true, 'text-padding': 3 };
const borgo = (a, b, c) => ['match', ['%', ['coalesce', ['get', 'rank'], 0], 3], 0, a, 1, b, c];
const CIMA = ['match', ['%', ['coalesce', ['get', 'ele'], 0], 3], 0, 'm-cima1', 1, 'm-cima2', 'm-cima3'];
const cover = (id, layer, filter, color, pattern) => [{ id, type: 'fill', source: 'o', 'source-layer': layer, ...(filter ? { filter } : {}), paint: { 'fill-color': color } }]
  .concat(pattern ? [{ id: id + '-retino', type: 'fill', source: 'o', 'source-layer': layer, ...(filter ? { filter } : {}), paint: { 'fill-pattern': pattern } }] : []);
const style = {
  version: 8, glyphs: 'sf://fonts/{fontstack}-{range}.pbf',
  sources: { o: { type: 'vector', tiles: ['sf://tiles/{z}/{x}/{y}.pbf'], minzoom: 6, maxzoom: 12, bounds: [12.3, 45.55, 13.95, 46.67],
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://openfreemap.org/">OpenFreeMap</a> · Timbri dei posti: <a href="https://lucide.dev/">Lucide</a>, <a href="https://tabler.io/icons">Tabler</a> · Confini: <a href="https://github.com/openpolis/geojson-italy">ISTAT, via openpolis</a> (CC BY 4.0)' } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': PAL.paper } },
    /* ogni terra col suo colore e il suo segno, dai dati veri (prati, landa, vigne e frutteti, roccia, sabbia, bosco, barena).
       La pianura: dove non c'è altro ci sono campi, e i solchi stanno sulla carta stessa, così è tutta uguale */
    { id: 'bg-campi', type: 'background', paint: { 'background-pattern': 'm-campi' } },
    ...cover('erba', 'landcover', ['all', cls('grass'), ['!', sub('scrub', 'heath')]], '#E2E8C4', 'm-erba'),
    ...cover('macchia', 'landcover', sub('scrub', 'heath'), '#E6E2BF', 'm-macchia'),
    ...cover('vigna', 'landcover', sub('vineyard', 'orchard'), '#EDDDD8', 'm-vigna'),
    ...cover('rock', 'landcover', cls('rock', 'ice'), PAL.rock, 'm-sassi'),
    ...cover('sabbia', 'landcover', cls('sand'), '#F4E9C0', 'm-sabbia'),
    ...cover('wood', 'landcover', cls('wood'), PAL.wood, 'p-wood'),
    { id: 'wood-pen', type: 'line', source: 'o', 'source-layer': 'landcover', minzoom: 10.6, filter: cls('wood'), layout: { 'line-join': 'round' }, paint: { 'line-color': PAL.woodInk, 'line-width': W(10, 0.7, 14, 1.4), 'line-opacity': 0.5 } },
    ...cover('wet', 'landcover', cls('wetland'), '#CFE0D8', 'm-palude'),
    /* i paesi: da lontano dei tettucci (quadratini messi a mano), da vicino tante casette. v36: prima c'era un tratteggio a matita, tolto perché le lineette erano troppe */
    ...cover('built', 'landuse', cls('residential', 'industrial', 'commercial', 'retail', 'suburb', 'neighbourhood'), PAL.built, ['step', ['zoom'], 'm-tetti', 11.4, 'm-case']),
    ...cover('water', 'water', null, PAL.water, 'm-onde'),
    { id: 'coast', type: 'line', source: 'o', 'source-layer': 'water', paint: { 'line-color': PAL.waterInk, 'line-width': W(7, 0.6, 14, 1.6), 'line-opacity': 0.8 } },
    { id: 'river', type: 'line', source: 'o', 'source-layer': 'waterway', layout: { 'line-cap': 'round' }, paint: { 'line-color': PAL.waterInk, 'line-width': W(8, 0.7, 14, 4.5), 'line-opacity': 0.75 } },
    { id: 'border', type: 'line', source: 'o', 'source-layer': 'boundary', filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': PAL.soft, 'line-width': 1.3, 'line-dasharray': [5, 3, 1, 3] } },
    { id: 'runway', type: 'line', source: 'o', 'source-layer': 'aeroway', filter: ['==', ['get', 'class'], 'runway'], paint: { 'line-color': PAL.pale, 'line-width': W(10, 1, 14, 12) } },
    road('minor-b', ['minor', 'service'], PAL.pale, W(11, 0.5, 14, 4.6), 11),
    { id: 'rail', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 8, filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': PAL.ink, 'line-width': 1.1, 'line-dasharray': [6, 3] } },
    road('tertiary-b', ['tertiary'], PAL.soft, W(9, 0.5, 14, 6.6), 9),
    road('secondary-b', ['secondary'], '#55524A', W(7, 0.5, 14, 8.6)),
    road('primary-b', ['primary', 'trunk'], '#2B2925', W(6, 0.8, 14, 10.6)),
    /* l'autostrada: una riga a penna dentro una passata di evidenziatore */
    { ...road('motorway', ['motorway'], PAL.acid, W(6, 2.6, 14, 15), 7.5), paint: { 'line-color': PAL.acid, 'line-width': W(6, 2.6, 14, 15), 'line-opacity': 0.95 } },
    road('motorway-b', ['motorway'], PAL.ink, W(6, 1.0, 14, 3.4)),
    road('minor', ['minor', 'service'], PAL.white, W(12.5, 0.3, 14, 2.8), 12.5),
    road('tertiary', ['tertiary'], PAL.white, W(12, 0.4, 14, 4.4), 12),
    road('secondary', ['secondary'], PAL.white, W(11, 0.4, 14, 6.2), 11),
    road('primary', ['primary', 'trunk'], PAL.white, W(10, 0.4, 14, 7.8), 10),
    /* le cime disegnate: da lontano solo il disegno, da vicino col nome scritto a mano sotto */
    { id: 'cime', type: 'symbol', source: 'o', 'source-layer': 'mountain_peak', minzoom: 7, maxzoom: 10, filter: ['all', ['==', ['get', 'class'], 'peak'], ['<=', ['get', 'rank'], 4]],
      layout: { 'icon-image': CIMA, 'icon-size': W(7, 0.42, 10, 0.6), 'icon-padding': 4, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'icon-opacity': 0.75 } },
    { id: 'peak', type: 'symbol', source: 'o', 'source-layer': 'mountain_peak', minzoom: 10, filter: ['all', ['==', ['get', 'class'], 'peak'], ['<=', ['get', 'rank'], 2]],
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Caveat'], 'text-size': 14, 'text-max-width': 8, 'icon-image': CIMA, 'icon-size': 0.62, 'icon-anchor': 'bottom', 'text-anchor': 'top', 'text-offset': [0, 0.05], 'text-optional': true },
      paint: { 'text-color': PAL.soft, 'text-halo-color': PAL.paper, 'text-halo-width': 1.2 } },
    { id: 'wname', type: 'symbol', source: 'o', 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Caveat'], 'text-size': 15, 'text-letter-spacing': 0.02, 'text-max-width': 6 }, paint: { 'text-color': '#234FB4', 'text-halo-color': PAL.water, 'text-halo-width': 1.2 } },
    { id: 'street', type: 'symbol', source: 'o', 'source-layer': 'transportation_name', minzoom: 11.5,
      layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name'], ['get', 'ref']], 'text-font': ['Caveat'], 'text-size': W(12, 13.5, 14.5, 17), 'symbol-spacing': 260, 'text-max-angle': 40 },
      paint: { 'text-color': PAL.ink, 'text-halo-color': PAL.white, 'text-halo-width': 1.5 } },
    label('hamlet', ['hamlet', 'suburb'], 12.5, 14, PAL.soft),
    label('village', ['village'], 10, W(10, 14, 14, 19), '#3B3833', 'Caveat', { ...GIRA, 'icon-image': ['step', ['zoom'], borgo('m-borgo3', 'm-borgo2', 'm-borgo3'), 12.4, ''], 'icon-size': 0.6, 'icon-optional': true }),
    label('town', ['town'], 8, W(8, 13.5, 14, 21), PAL.ink, 'Londrina', { ...GIRA, 'text-letter-spacing': 0.02, 'icon-image': ['step', ['zoom'], borgo('m-borgo1', 'm-borgo2', 'm-borgo3'), 11.2, ''], 'icon-size': W(8, 0.5, 11, 0.72) })
    /* v37: i quattro capoluoghi non sono più qui: li scrive la pagina (CAPO, più sotto), grandi, e li sposta se un evento ci finisce sopra */
  ]
};
/* v37 · su telefono, alla prima vista, il Friuli deve stare sopra il pulsante «attacca» (prima Trieste ci finiva sotto).
   Il margine sotto arriva fino al pulsante e alla striscia «da non perdere»; alla mappa restano comunque almeno 110 px */
let suPiu = 0, suOra = 0;   /* v44.2 · di quanto la vista di partenza sta più in basso, perché i foglietti a nord non finiscano sotto i comandi */
const padSotto = () => { const base = Math.round(Math.min(205, innerHeight * .3)), su = Math.round(($('count')?.getBoundingClientRect().bottom || 196) + 4 + suPiu), a = $('dock')?.getBoundingClientRect().top;   /* #dock è fermo anche mentre il pulsante saluta */
  if (!a) return base; const fino = Math.round(innerHeight - a + 2);
  return Math.round(Math.min(fino, innerHeight - su - 110)); };
const pad0 = padSotto();
const map = new maplibregl.Map({ container: 'map', style, bounds: [[12.3, 45.55], [13.95, 46.67]], fitBoundsOptions: { padding: wide.matches ? { top: 40, bottom: 92, left: 40, right: 48 } : { top: Math.round(($('count')?.getBoundingClientRect().bottom || 196) + 4), bottom: pad0, left: 10, right: 16 } },
  minZoom: 6.2, maxZoom: 14.5, maxBounds: wide.matches ? [[10.9, 44.5], [15.4, 47.7]] : [[10.9, 43.3], [15.4, 48.5]], dragRotate: false, pitchWithRotate: false, attributionControl: false });
map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.on('error', e => console.warn('mappa:', e.error?.message || e));
const meEl = document.createElement('div'); meEl.className = 'me';
const meLabel = () => { meEl.classList.toggle('is-qui', !!qui); meEl.title = qui ? 'Sei qui: tocca per vedere cosa c’è vicino' : home ? 'Parti da ' + home.n + ': tocca per cambiare' : ''; meEl.setAttribute('aria-label', meEl.title);
  meEl.innerHTML = '<span>' + (qui ? 'sei qui' : 'parti da ' + esc(home ? home.n : '')) + '</span>'; };
meEl.setAttribute('role', 'button'); meEl.tabIndex = 0; meEl.onclick = ev => { ev.stopPropagation(); qui ? openQui() : openHome(); };
meEl.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); meEl.click(); } };
const meMk = new maplibregl.Marker({ element: meEl });
/* v45 · senza una posizione vera o un comune scelto sulla mappa non c'è nessun punto (prima c'era un «tu · Udine» fisso) */
const meDraw = () => { const o = origin(); meLabel(); if (o && inFvg(o)) meMk.setLngLat(o).addTo(map); else meMk.remove(); };
meDraw();
const quiB = document.createElement('button'); quiB.type = 'button'; quiB.className = 'quib'; quiB.id = 'quiB';
quiB.innerHTML = '<i class="ti ti-current-location" aria-hidden="true"></i><span>dove sono?</span>'; $('map').parentNode.appendChild(quiB);

const line = e => { const src = map.getSource('line'); if (!src) return;
  src.setData({ type: 'FeatureCollection', features: e && origin() ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: [origin(), e.ll] }, properties: {} }] : [] }); };
const ZONE = [];
map.on('load', () => {
  /* il Friuli è un foglio ritagliato a forbice e attaccato al muro: fuori c'è il muro, sotto due fogli colorati */
  const E = window.SF_EDGE;
  if (E) {
    /* v37 · il muro arriva più lontano (vedi maxBounds): stesso buco a forma di Friuli, cornice più grande */
    const muro = { ...E.mask, geometry: { ...E.mask.geometry, coordinates: [[[9.4, 42.2], [9.4, 49.6], [16.9, 49.6], [16.9, 42.2], [9.4, 42.2]], ...E.mask.geometry.coordinates.slice(1)] } };
    map.addSource('edge', { type: 'geojson', data: muro });
    map.addLayer({ id: 'edge-acid', type: 'fill', source: 'edge', paint: { 'fill-color': PAL.acid, 'fill-antialias': false } });
    const SH = wide.matches ? 6 : 4; /* spessore dell'ombra: più sottile su telefono, dove il foglio è piccolo */
    map.addLayer({ id: 'edge-hot', type: 'fill', source: 'edge', paint: { 'fill-color': PAL.hot, 'fill-translate': [SH, SH], 'fill-antialias': false } });
    map.addSource('sheet', { type: 'geojson', data: E.sheet });
    map.addLayer({ id: 'edge-in', type: 'line', source: 'sheet', paint: { 'line-color': PAL.ink, 'line-width': 2.5 } }, 'edge-acid');
    map.addLayer({ id: 'edge-wall', type: 'fill', source: 'edge', paint: { 'fill-color': PAL.wall, 'fill-translate': [SH * 2, SH * 2], 'fill-antialias': false } });
    /* v35: il muro a puntini (icon/muro-puntini.svg, scelto da Roberto) anche attorno alla regione. Sulla mappa i retini crescono con lo zoom:
       alla vista di partenza i puntini hanno la stessa misura di quelli del muro di fianco */
    { const im = new Image(); im.onload = () => { try { const S = 640, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); c.fillStyle = PAL.wall; c.fillRect(0, 0, S, S); c.drawImage(im, 0, 0, S, S);
      const f = Math.pow(2, map.getZoom() - Math.floor(map.getZoom()));
      if (!map.hasImage('muro')) map.addImage('muro', c.getImageData(0, 0, S, S), { pixelRatio: 2 * f }); if (map.getLayer('edge-wall')) map.setPaintProperty('edge-wall', 'fill-pattern', 'muro'); } catch (e) {} }; im.src = 'icon/muro-puntini.svg'; }
    map.addLayer({ id: 'edge-out', type: 'line', source: 'sheet', paint: { 'line-color': PAL.ink, 'line-width': 1.5, 'line-translate': [SH * 2, SH * 2] } });
    /* v36: i nomi di città e paesi stanno sopra il bordo del foglio, così un nome sul confine (Gorizia) si legge intero anche da lontano:
       se serve passa sopra le strisce gialla e rosa e sopra il muro, come già fanno i nomi delle zone. Salgono solo i posti del Friuli
       (E.dentro = il confine vero, fatto da strumenti/edge36.py): il foglio arriva 1 km oltre il confine e senza questo filtro
       sul muro finirebbero anche Nova Gorica, Cordignano e gli altri paesi di là. Quelli non si disegnano più */
    ['hamlet', 'village', 'town', 'city'].forEach(id => { if (!map.getLayer(id)) return;
      map.setFilter(id, ['all', map.getFilter(id), ['within', E.dentro || E.sheet]]); map.moveLayer(id); });
    E.tapes.forEach(([lo, la, rot]) => { const el = document.createElement('div'); el.className = 'tape-m'; el.innerHTML = `<span style="transform:rotate(${rot}deg)"></span>`;
      new maplibregl.Marker({ element: el, anchor: 'center', offset: [6, 6] }).setLngLat([lo, la]).addTo(map); });
  }
  /* nomi delle zone scritti a mano, ognuno col suo disegno: abete, guglie, grappolo, gubana, sassi, pannocchia, muretto, casone, pesce, vela */
  const ZD = { 'Carnia': 'z-carnia', 'Val Canale': 'z-canale', 'Alpi Giulie': 'z-giulie', 'Dolomiti Friulane': 'z-dolomiti', 'Magredi': 'z-magredi', 'Valli del Natisone': 'z-natisone', 'Collio': 'z-collio', 'Carso': 'z-carso',
    'Laguna di Marano': 'z-marano', 'Laguna di Grado': 'z-grado', 'Golfo di Trieste': 'z-golfo', 'Bassa friulana': 'z-bassa' };
  const zd = t => { const a = CARTA[ZD[t]]; return a ? `<svg class="area-d${/Laguna|Golfo/.test(t) ? ' is-sea' : ''}" viewBox="0 0 ${a.w} ${a.h}" aria-hidden="true"><path d="${a.d}" fill="currentColor" fill-rule="evenodd"/></svg>` : ''; };
  [['Carnia', 12.93, 46.46, -6, 1], ['Val Canale', 13.44, 46.5, 4], ['Alpi Giulie', 13.5, 46.39, -3, 1], ['Dolomiti Friulane', 12.52, 46.32, 5, 1], ['Magredi', 12.78, 46.05, -4], ['Valli del Natisone', 13.53, 46.15, 6],
    ['Collio', 13.5, 45.985, -5], ['Carso', 13.71, 45.775, -8], ['Laguna di Marano', 13.15, 45.732, 3], ['Laguna di Grado', 13.41, 45.712, -3], ['Golfo di Trieste', 13.56, 45.625, -4, 1], ['Bassa friulana', 13.2, 45.86, 3]].forEach(([t, lo, la, rot, big]) => {
    const el = document.createElement('div'); el.className = 'area' + (big ? '' : ' is-minor'); el.innerHTML = zd(t) + `<span style="transform:rotate(${rot}deg)">${t}</span>`;
    ZONE.push({ el, mk: new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lo, la]).addTo(map) });
  });
  map.addSource('poi', { type: 'geojson', data: { type: 'FeatureCollection', features: PLACES.map(e => ({ type: 'Feature', geometry: { type: 'Point', coordinates: e.ll }, properties: { id: e.id, col: e.fam === 'memoria' ? '#44403C' : e.col } })) } });
  /* v37: i puntini dei posti sono simboli della cartina, sotto tutti i nomi: così dove c'è una scritta, un pin o un timbro il puntino non si disegna
     (prima erano cerchi sempre sopra, e finivano dentro le parole). Valgono a ogni zoom: ci tornano anche i timbri che non trovano spazio */
  map.addLayer({ id: 'poi-dots', type: 'symbol', source: 'poi', filter: ['in', ['get', 'id'], ['literal', []]],
    layout: { 'icon-image': ['concat', 'dot-', ['coalesce', ['get', 'col'], '#151515']], 'icon-size': W(7, 0.6, 9.4, 1), 'icon-padding': 0 } }, map.getLayer('cime') ? 'cime' : undefined);
  map.on('mousemove', 'poi-dots', () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', 'poi-dots', () => { map.getCanvas().style.cursor = ''; });
  /* v37 · 'ingombri': quadratini invisibili messi sopra pin, timbri e nomi scritti in pagina (li aggiorna ordina()). È l'ultimo livello di scritte,
     quindi la cartina lo sistema per primo e i suoi nomi non finiscono lì sotto: si spostano di lato o spariscono */
  map.addImage('vuoto', { width: 8, height: 8, data: new Uint8Array(8 * 8 * 4) });
  map.addSource('ingombri', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'ingombri', type: 'symbol', source: 'ingombri', layout: { 'icon-image': 'vuoto', 'icon-size': ['get', 's'], 'icon-allow-overlap': true, 'icon-padding': 1 } });
  map.addSource('line', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'line', type: 'line', source: 'line', paint: { 'line-color': PAL.hot, 'line-width': 3, 'line-dasharray': [2, 1.6] } });
});
let markers = [];
/* Gerarchia: più gente dice "ci vado", più il pin è grande. Sopra le 100 persone mostra anche il numero. */
const tier = e => { const n = count(e); return n >= 100 ? 3 : n >= 50 ? 2 : n >= 25 ? 1 : 0; };
const SIZE = [[36, 20], [42, 23], [50, 28], [58, 32]], DOTS_Z = 9.4;
function pinHtml(e) {
  const fv = isFav(e.id), fnew = fv && favNew === e.id ? 'is-new' : '';
  if (fv && isPlace(e)) return `<span class="favp ${selected === e.id ? 'is-selected' : ''} ${e.r === 1 ? 'is-top' : ''} ${fnew}">${selected === e.id ? `<span class="sf-pin__title">${esc(e.t)}</span>` : ''}${heart(true)}${artOf(e)}</span>`;
  if (e.c === 'poi' && !e.user) return stamp(e, `poi-art ${selected === e.id ? 'is-selected' : ''} ${e.r === 1 ? 'is-top' : ''}`, (selected === e.id ? `<span class="sf-pin__title">${esc(e.t)}</span>` : '') + (pvotes[e.id] > 0 ? '<i class="liked" aria-hidden="true"></i>' : ''));
  const sel = selected === e.id, live = isLive(e), exp = live && left(e) <= 30, t = tier(e), [w0, f0] = SIZE[t], w = e.user ? Math.min(62, w0 + 10) : w0, f = e.user ? f0 + 5 : f0;   /* v46 · il foglietto rosa di una persona è una misura più grande */
  const cls = ['sf-pin', 'c-' + e.c, sel ? 'is-selected' : '', e.user ? 'is-user' : '', exp ? 'is-expiring' : '', 't' + t, e.ph && !fv ? 'has-ph' : '', fv ? 'is-fav' : '', fnew].join(' ');
  const state = exp ? `<span class="sf-pin__state sf-tag">-${left(e)}'</span>`
    : live ? `<span class="sf-pin__ring"></span><span class="sf-pin__state sf-tag"><span class="sf-dot" aria-hidden="true"></span>Live</span>` : '';
  const kind = e.user && e.k ? `<span class="pin-k c-${e.k}" aria-hidden="true"></span>` : '';
  const crowd = t >= 2 ? `<span class="pin-n"><i class="ti ti-walk" aria-hidden="true"></i>${count(e)}</span>` : '';
  return `<div class="${cls}" style="--size-pin:${w}px;--size-pin-selected:${Math.max(48, w + 6)}px;font-size:${f}px">${sel ? `<span class="sf-pin__title">${esc(e.t)}</span>` : ''}${fv ? heart(true, 'pin-heart') : ''}${state}${kind}${e.ph && !fv ? `<img class="pin-ph" src="${esc(e.ph)}" alt="">` : sym(e)}${crowd}${e.user && !sel ? `<span class="pin-h pin-t">${esc(e.t)}</span>` : hash(e) && !sel ? `<span class="pin-h">${esc(hash(e))}</span>` : ''}</div>`;   /* v46 · sotto il foglietto di una persona c'è il titolo */
}
const isPlace = e => e.c === 'poi' && !e.user;
/* voti ai posti nella versione condivisa: quanti dicono che vale la visita */
const pvText = id => { const o = R.pv[id] || { up: 0, dn: 0 }, t = []; if (o.up) t.push(o.up === 1 ? '1 persona dice che vale la visita' : o.up + ' persone dicono che vale la visita'); if (o.dn) t.push((o.dn === 1 ? '1 persona dice' : o.dn + ' dicono') + ' che si può saltare');
  return t.length ? t.join(', ') + '.' : 'Nessuno ha ancora votato questo posto: il tuo sarebbe il primo voto.'; };
const likeT = e => { const up = cloud ? (R.pv[e.id]?.up || 0) : 0, mine_ = pvotes[e.id] > 0;
  return mine_ ? (up > 1 ? 'Vale la visita per te e ' + (up === 2 ? 'un’altra persona' : 'altre ' + (up - 1)) : 'Per te vale la visita') : up ? 'Vale la visita per ' + (up === 1 ? '1 persona' : up + ' persone') : ''; };
/* ---------- già che sei lì: i posti attorno a un evento, e attorno a un posto gli eventi veri dei prossimi giorni ---------- */
const fmtNear = k => k < 0.95 ? 'a ' + Math.max(1, Math.round(k * 10)) * 100 + ' m' : 'a ' + (k < 9.5 ? k.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(k)) + ' km';
const nb = (x, sub) => `<button type="button" class="nb" data-near="${esc(x.id)}">${isPlace(x) ? stamp(x, 'in-row') : `<span class="sq c-${x.c}">${sym(x)}</span>`}<span><b>${esc(x.t)}</b><small>${esc(sub)}</small></span><i class="ti ti-chevron-right" aria-hidden="true"></i></button>`;
function nearBlock(e) {
  const d = x => dist(x.ll, e.ll), byD = (a, b) => d(a) - d(b);
  if (isPlace(e)) { const sober = e.pk === 'memoria';
    const ev = sober ? [] : all().filter(x => isFinite(x.e) && !x.user && d(x) <= 8).sort((a, b) => a.s - b.s).slice(0, 3);
    const pl = PLACES.filter(x => x.id !== e.id && (!sober || x.fam === 'memoria' || x.fam === 'storia') && d(x) <= 4).sort(byD).slice(0, 3);
    return ev.length || pl.length ? `<div class="nearby"><b>${sober ? 'Nei dintorni' : 'Da queste parti'}</b>${ev.map(x => nb(x, span(x) + ' · ' + fmtNear(d(x)))).join('')}${pl.map(x => nb(x, (x.tag || 'Posto') + ' · ' + fmtNear(d(x)))).join('')}</div>` : ''; }
  let pl = PLACES.filter(x => x.pk !== 'memoria' && d(x) <= 3).sort((a, b) => (a.r - b.r) || byD(a, b)).slice(0, 3);
  if (pl.length < 2) pl = PLACES.filter(x => x.pk !== 'memoria' && d(x) <= 10).sort(byD).slice(0, 3);
  return pl.length ? `<div class="nearby"><b>Già che sei lì</b>${pl.sort(byD).map(x => nb(x, (x.tag || 'Posto') + ' · ' + fmtNear(d(x)))).join('')}</div>` : '';
}
/* ---------- ricorrenze: i posti con una data fissa nel loro «quando» tornano nel giorno giusto. Sono promemoria, non eventi verificati ---------- */
const MI = { gennaio: 0, febbraio: 1, marzo: 2, aprile: 3, maggio: 4, giugno: 5, luglio: 6, agosto: 7, settembre: 8, ottobre: 9, novembre: 10, dicembre: 11 };
const MRE = Object.keys(MI).join('|');
const recDays = wn => { const out = [], t = nrm(wn), rng = new RegExp('dal (\\d{1,2}) al (\\d{1,2}) (' + MRE + ')').exec(t);
  if (rng) { for (let g = +rng[1]; g <= +rng[2]; g++) out.push([MI[rng[3]], g]); return out; }
  const re = new RegExp('(\\d{1,2})º?(?: e (\\d{1,2}))? (' + MRE + ')', 'g'); let m; while ((m = re.exec(t))) { out.push([MI[m[3]], +m[1]]); if (m[2]) out.push([MI[m[3]], +m[2]]); } return out; };
let REC = null;
const recOn = k => { REC ||= PLACES.filter(x => x.wn).map(x => ({ p: x, days: recDays(x.wn) })).filter(x => x.days.length);
  const g = new Date(); g.setDate(g.getDate() + k); return REC.filter(x => x.days.some(([m, n]) => m === g.getMonth() && n === g.getDate())).map(x => x.p); };
const recBlock = (k, sub) => { const r = recOn(k); return r.length ? `<div class="group ${sub ? 'is-sub' : ''}">Ricorrenze · ${r.length}</div><p class="sf-small rec-lead">${ill('pignarul', 'ill-rec')}Si usa da sempre in questo giorno. Il programma di quest’anno va controllato.</p>${r.map(row).join('')}` : ''; };
let largoK = { chiave: '', k: 1 };
function drawPins(list) {
  markers.forEach(m => m.remove()); markers = [];
  let groups = []; const z = map.getZoom(), allPlaces = only === 'poi' || !!q.trim();
  /* i luoghi fissi non devono affollare: da lontano solo i luoghi simbolo, gli altri compaiono avvicinandosi */
  dotIds = allPlaces || z >= DOTS_Z ? [] : list.filter(e => isPlace(e) && e.r !== 1 && e.id !== selected && !isFav(e.id)).map(e => e.id);   /* v37: il filtro dei puntini lo mette ordina() */
  list = list.filter(e => !isPlace(e) || e.id === selected || allPlaces || isFav(e.id) || (e.r === 1 ? z >= 6.8 : z >= DOTS_Z));
  const ord = list.slice().sort((a, b) => (b.id === selected) - (a.id === selected) || isFav(b.id) - isFav(a.id) || (a.r || 0) - (b.r || 0) || count(b) - count(a));
  const fai = k => { const gs = []; ord.forEach(e => {
    const p = map.project(e.ll), solo = e.id === selected || isFav(e.id) || !!e.mine;   /* il proprio pin non finisce mai in un mucchio */
    const g = solo ? null : gs.find(g => !g.solo && g.place === isPlace(e) && Math.hypot(g.p.x - p.x, g.p.y - p.y) < (g.place ? (z < 8 ? 20 : 26) : (30 + SIZE[tier(g.items[0])][0] / 4) * k));
    g ? g.items.push(e) : gs.push({ p, items: [e], solo, place: isPlace(e) }); }); return gs; };
  /* v39 · i giorni pieni (cento e passa eventi): se sullo schermo ci sono più mucchi di quanti ce ne stanno comodi, si raccolgono a distanza
     più larga. Restano pochi numeri ben staccati e c'è posto per i nomi; nei giorni normali non cambia niente. La misura scelta resta ferma
     finché non cambia la vista, così aprire una scheda non rimescola i mucchi */
  { const C = map.getContainer(), cw = C.clientWidth, ch = C.clientHeight, ce = map.getCenter();
    const su = wide.matches ? 40 : Math.round(($('count')?.getBoundingClientRect().bottom || 196) - C.getBoundingClientRect().top + 4), giu = wide.matches ? 92 : padSotto();
    const posto = Math.max(8, Math.min(40, Math.round((cw - 26) * Math.max(120, ch - su - giu) / 15000)));
    const inVista = gs => gs.filter(g => !g.place && !g.solo && g.p.x > 0 && g.p.x < cw && g.p.y > 0 && g.p.y < ch).length;
    const chiave = [z.toFixed(2), ce.lng.toFixed(3), ce.lat.toFixed(3), cw, ch, when, only, q.trim(), list.length].join('|');
    let k = 1;
    if (largoK.chiave === chiave) k = largoK.k; else { while (k < 2.3 && inVista(fai(k)) > posto) k *= 1.2; largoK = { chiave, k }; }
    groups = fai(k); }
  const disegna = () => { markers.forEach(m => m.remove()); markers = []; groups.forEach(g => {
    const e = g.items[0], el = document.createElement('div');
    el.className = 'mk'; el.tabIndex = 0; el.setAttribute('role', 'button');
    if (g.items.length > 1) {
      el.setAttribute('aria-label', g.items.length + (g.place ? ' posti vicini' : ' eventi vicini'));
      const tot = g.items.reduce((n, x) => n + count(x), 0), big = tot >= 100 ? 50 : tot >= 50 ? 44 : 36;
      el.innerHTML = `<div class="sf-cluster" style="width:${big}px;height:${big}px"><span class="c-${g.items[0].c}"></span><span class="c-${g.items[1].c}"></span><b>${g.items.length}</b></div>`;
      if (g.place) el.innerHTML = stamp(e, `poi-art ${e.r === 1 ? 'is-top' : ''}`, `<b class="poi-n">${g.items.length}</b>`);
      el.onclick = ev => { ev.stopPropagation();
        const b = new maplibregl.LngLatBounds(); g.items.forEach(x => b.extend(x.ll));
        /* v39 · eventi nello stesso identico punto (la stessa piazza, lo stesso teatro): avvicinarsi non li separa mai, quindi si apre il loro elenco */
        mossa = true;   /* toccare un mucchio è muovere la mappa: da qui non si rimette più da sola su tutto il Friuli (succedeva aprendo l'elenco di un mucchio) */
        const a = map.project(b.getSouthWest()), c = map.project(b.getNorthEast()), daVicino = Math.hypot(a.x - c.x, a.y - c.y) * Math.pow(2, 14.5 - map.getZoom());
        if (!g.place && (daVicino < 34 || map.getZoom() > 13.5)) return openGroup(g.items);
        if (map.getZoom() > 13.5) return open(e.id);
        /* il tocco su un mucchio deve sempre avvicinare. Nei giorni pieni i mucchi sono larghi, e l'inquadratura che li contiene tutti può
           essere quella in cui si è già: allora ci si avvicina comunque di un livello abbondante, sul punto dove stanno in media i suoi eventi */
        const cam = map.cameraForBounds(b, { padding: 120, maxZoom: 14 }), zOra = map.getZoom();
        if (cam && cam.zoom >= zOra + .9) map.fitBounds(b, { padding: 120, maxZoom: 14, animate: !calm.matches });
        else map.easeTo({ center: [g.items.reduce((n, x) => n + x.ll[0], 0) / g.items.length, g.items.reduce((n, x) => n + x.ll[1], 0) / g.items.length], zoom: Math.min(14, zOra + 1.3), animate: !calm.matches }); };
    } else {
      el.setAttribute('aria-label', (isFav(e.id) ? 'Tra i tuoi preferiti: ' : '') + e.t);
      el.innerHTML = pinHtml(e);
      el.onclick = ev => { ev.stopPropagation(); open(e.id); };
    }
    el.onkeydown = ev => { if (ev.key === 'Enter') el.click(); };
    const m = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] }).setLngLat(g.items.length > 1 ? g.items[0].ll : e.ll).addTo(map);
    el.style.zIndex = e.id === selected ? 9 : isFav(e.id) ? 8 : g.place ? 0 : (g.items.length > 1 ? 1 : 2 + tier(e)) + (isLive(e) ? 1 : 0);
    m._g = g; markers.push(m);
  }); };
  disegna();
  /* v39 · due foglietti non si devono mai pestare. Dopo averli disegnati si misurano come sono davvero (bordo, ombra e testa della puntina
     compresi): se due si toccano diventano un mucchio solo, e si ridisegna. Chi sta fuori dai mucchi (scelto, preferiti, i propri) lo scosta ordina() */
  for (let giro = 0; giro < 6; giro++) {
    const B = markers.filter(m => m._g && !m._g.place && !m._g.solo).map(m => ({ g: m._g, r: [...m.getElement().querySelectorAll('.sf-pin, .sf-cluster, .sf-pin__state, .sf-pin__title, .pin-n')].map(x => { const r = x.getBoundingClientRect(); if (r.width < .5) return null;
      const su = x.matches('.sf-pin') ? parseFloat(getComputedStyle(x).fontSize) * .66 + 3 : x.matches('.sf-cluster') ? 8 : 1, d = x.matches('.sf-pin, .sf-cluster') ? 8 : 1; return { l: r.left - d, t: r.top - su, r: r.right + d + 1, b: r.bottom + d }; }).filter(Boolean) }));
    const via = new Set(), tocca = (a, b) => a.r.some(p => b.r.some(o => Math.min(p.r, o.r) - Math.max(p.l, o.l) > 0 && Math.min(p.b, o.b) - Math.max(p.t, o.t) > 0));
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (via.has(a.g) || via.has(b.g) || !tocca(a, b)) continue;
      const [tiene, entra] = a.g.items.length >= b.g.items.length ? [a.g, b.g] : [b.g, a.g]; tiene.items.push(...entra.items); via.add(entra); }
    if (!via.size) break; groups = groups.filter(g => !via.has(g)); disegna(); }
}
/* ---------- v37 · ordine sulla mappa: a ogni zoom niente deve coprire niente ----------
   Chi vince, dall'alto:
   1. eventi, mucchi di eventi, il posto scelto e i preferiti: non si nascondono e non si spostano mai;
   2. i nomi dei quattro capoluoghi: grandi, scritti in pagina (non dentro la cartina) così si possono spostare di fianco a un evento;
   3. i nomi delle zone col loro disegno: si spostano di poco, e se non c'è posto spariscono finché non ci si avvicina;
   4. i timbri dei posti: restano dove c'è spazio, gli altri tornano puntini (si toccano lo stesso);
   5. i nomi scritti nella cartina (cittadine, paesi, monti, acque): li sposta o li toglie la cartina stessa, che vede tutto quello
      che c'è sopra attraverso il livello invisibile 'ingombri'. */
/* v46 · ogni capoluogo ha il suo disegno, preso dalla città vera (Roberto, 29/12: «personalizza lo sketch… basandoti sulla vera città,
   e rendilo un pelo più importante che però non dia fastidio»). Stessa penna della cartina; f è la sagoma di carta che sta sotto
   al tratto, così strade e retini non ci si impastano. Si rifanno con strumenti/v46/citta/citta4.py */
const CAPOD = {
  /* il colle col castello e il campanile con l’angelo */
  Udine: { w: 56, h: 41, f: 'M7.31 31.51L2.01 34.87L0.91 35.76L0.46 36.59L0.69 37.35L1.18 37.72L1.62 37.8L3.24 37.21L8.76 33.92L11.5 32.48L13.74 30.97L17.73 29.37L22.92 28.16L27.88 27.41L28.67 27.66L29.39 27.34L32.03 27.61L41.01 29.21L44.64 31.01L52.04 36.4L54.02 37.42L54.49 37.49L55.04 37.3L55.34 36.99L55.51 36.43L55.3 35.76L54.03 34.34L52.4 32.99L45.87 28.63L42.24 26.88L42.58 25.27L42.66 23.86L42.79 16.28L43.53 15.83L43.77 15.04L43.57 14.45L42.44 12.67L40.33 10.33L39.65 9.89L38.93 9.77L34.51 9.81L29.41 9.99L21.25 9.8L20.45 9.88L19.72 10.3L17.1 13.58L16.17 15.34L16.25 15.83L16.61 16.31L17.02 16.51L17.66 16.49L17.9 21.02L17.69 24.41L17.81 26.2L15.04 27.17L14.92 18L15.07 12.48L14.96 11.79L14.12 9.51L12.62 5.98L13.51 5.39L15.12 3.69L15.19 3.33L15.04 2.86L14.34 2.48L13.67 2.71L11.16 4.23L10.58 4.06L8.41 2.85L7.68 2.97L7.26 3.51L7.25 4L7.45 4.39L8.66 5.46L9.74 6.07L7.26 12.57L7.37 24.52L7.17 30.3ZM12.17 1.42L11.33 0.98L10.47 1.08L9.96 1.96L10.16 2.9L11.02 3.39L11.87 3.24L12.26 2.78L12.44 2.28Z',
    d: 'M11.92 1.87L11.81 1.69L11.55 1.52L11.11 1.4L10.75 1.43L10.58 1.6L10.42 1.95L10.44 2.48L10.6 2.72L10.86 2.88L11.24 2.97L11.53 2.91L11.75 2.74L11.94 2.43L12 2.2ZM7.88 4.19L8.91 5.08L9.5 5.44L10.42 5.85L9.99 6.57L9.22 8.46L7.88 11.96L7.71 12.61L7.8 15.34L7.74 20.78L7.82 24.52L7.62 30.3L7.79 31.73L2.25 35.25L1.19 36.1L0.94 36.45L0.91 36.66L0.94 36.88L1.19 37.22L1.38 37.32L1.81 37.32L3.04 36.81L8.54 33.53L11.27 32.09L13.52 30.58L14.43 30.16L17.26 29.06L18.88 28.56L22.85 27.72L24.91 27.47L27.97 26.95L28.05 26.95L28.38 27.18L28.6 27.21L29.02 27.08L29.19 26.89L30.36 26.94L32.11 27.17L36.12 27.95L40.17 28.53L41.48 28.91L43.54 29.85L44.88 30.63L47.37 32.42L49.51 34.1L52.29 36.03L54.22 37.01L54.62 37.01L54.94 36.78L55.06 36.4L54.94 36.03L53.47 34.41L52.41 33.56L45.64 29.02L43.88 28.1L41.71 27.16L42.09 25.51L42.19 24.18L42.36 19.76L42.32 15.8L42.58 15.86L43.02 15.72L43.29 15.34L43.33 15.11L43.18 14.68L42.09 12.96L40.01 10.65L39.82 10.45L39.57 10.33L38.94 10.22L36.55 10.29L34.51 10.26L29.41 10.44L26.35 10.37L23.97 10.23L21.25 10.25L20.57 10.31L19.97 10.67L17.45 13.85L16.75 15.02L16.62 15.42L16.75 15.81L17.09 16.06L17.51 16.06L18.02 15.67L18.07 15.85L18.35 21.02L18.16 23.74L18.14 25.44L18.33 26.53L16.93 26.95L14.52 27.84L14.63 26.16L14.64 23.78L14.47 17.66L14.5 14.94L14.63 12.55L14.52 11.91L13.45 9.04L12.4 6.52L12.27 6.25L11.87 5.83L12.63 5.46L13.2 5.06L14.66 3.6L14.72 3.48L14.72 3.22L14.66 3.1L14.45 2.95L14.18 2.95L11.87 4.42L11.2 4.68L10.98 4.67L10.39 4.47L8.48 3.37L8.18 3.27L7.88 3.37L7.7 3.62L7.7 3.93ZM9.63 30.58L9.65 28.6L10.02 19.76L10.02 18.06L9.76 12.74L10.73 9.67L11.14 8.57L12.65 12.59L12.44 19.7L12.57 25.14L12.54 27.52L12.68 28.57L11.65 29.16ZM26.01 12.18L30.09 12.28L38.84 11.99L40.31 13.98L38.92 14.17L37.56 14.21L35.52 14.1L32.11 13.8L29.39 13.77L28.37 13.82L25.66 14.15L23.28 14.29L20.9 14.33L19.19 14.48L21.13 12.07L23.97 12.05ZM20.17 25.1L20.09 23.74L20.11 21.36L20 18.98L20.05 16.38L20.9 16.34L22.94 16.38L24.64 16.35L28.71 16.02L33.48 16.07L36.54 15.96L38.92 15.95L40.32 15.86L40.31 19.76L40.13 25.19L40.37 26.82L35.41 25.77L32.33 25.3L32.45 24.38L32.47 23.35L32.33 22.43L32.2 22.11L31.7 21.33L31.06 20.67L30.48 20.24L30.06 20.1L29.63 20.24L28.93 20.91L28.48 21.43L28.05 22.24L27.86 23.13L27.72 25.2L23.21 25.42L21.86 25.65L20.12 26.08ZM29.47 25.18L29.46 23.13L29.51 22.72L29.68 22.31L30.11 21.74L30.75 22.45L30.96 22.88L31.02 23.35L31.03 25.22ZM12.03 15.16L11.74 14.9L11.48 14.78L11.22 14.74L10.8 14.85L10.61 14.97L10.51 15.12L10.3 15.64L10.29 15.86L10.5 16.15L10.83 16.35L11.24 16.45L11.47 16.42L11.87 16.15L12.19 15.71L12.2 15.49ZM26.95 18.81L26.72 18.5L26.37 18.31L26.01 18.41L25.3 18.86L25.21 19.07L25.23 19.32L25.38 19.7L25.65 20.1L25.87 20.21L26.14 20.19L26.49 20.08L26.75 19.89L27.01 19.41L27.02 19.06ZM23.22 18.99L22.94 18.69L22.67 18.54L22.27 18.58L21.71 18.98L21.46 19.57L21.44 19.84L21.58 20.02L22.31 20.37L22.56 20.4L22.79 20.32L23.09 20.07L23.27 19.74L23.32 19.38ZM38.52 18.78L38.24 18.56L37.73 18.39L37.28 18.35L37.08 18.45L36.92 18.79L36.87 19.16L36.95 19.64L37.1 19.94L37.44 20.14L37.75 20.2L38.14 20.05L38.47 19.73L38.65 19.41L38.68 19.09ZM34.65 18.94L34.2 18.49L33.95 18.46L33.64 18.56L33.25 18.75L32.98 18.98L32.87 19.31L32.92 19.68L33.14 19.95L33.62 20.2L34.05 20.26L34.32 20.18L34.67 19.95L34.84 19.63L34.84 19.29Z' },
  /* il Faro della Vittoria, Miramare sullo scoglio e il mare */
  Trieste: { w: 56, h: 41, f: 'M4.41 33.85L2.57 34.36L0.76 35.37L0.31 36.22L0.54 36.98L1.04 37.35L1.53 37.43L5.05 36.45L7.51 37.47L8.55 37.66L9.61 37.49L11.45 36.65L12.04 36.61L13.97 37.64L12.33 38.52L11.93 39.04L11.88 39.46L12.06 39.99L12.37 40.28L12.9 40.44L16.23 39.54L16.9 39.69L18.78 40.54L19.77 40.75L21.1 40.57L23.35 39.75L26.32 40.61L27.13 40.68L27.51 40.49L27.8 40.05L27.8 39.52L27.51 39.09L25.39 37.96L23.85 37.48L25.92 36.8L28.39 37.74L29.86 37.91L30.91 37.68L33.01 36.88L35.02 37.66L33.85 38.05L32.27 38.92L32.05 39.58L32.45 40.27L33.04 40.43L36.22 39.69L38.68 40.81L40.19 41.02L41.89 40.65L43.89 39.53L44.34 38.97L44.22 38.24L43.84 37.93L43.44 37.87L40.86 38.66L39.81 38.79L37.58 37.78L40.09 36.8L42.58 37.65L43.7 37.75L44.68 37.53L46.84 36.59L49.39 37.41L50.79 37.52L53.09 37.07L54.98 36.2L55.35 35.75L55.42 35.32L55.23 34.81L54.75 34.48L50.45 35.03L48.3 34.14L47.2 33.89L45.67 34.08L43.56 35.06L41.16 34.28L40.13 34.11L39.01 34.27L36.54 35.18L34.34 34.44L32.94 34.27L31.99 34.5L30.16 35.42L29.49 35.57L26.64 34.23L25.6 34.11L24.58 34.26L26.51 32.66L28.86 32.06L34.59 31.73L45.11 31.49L47.09 31.63L50.35 32.2L51.11 32.56L53.44 34.39L54.13 34.44L54.56 34.22L54.92 33.68L54.92 33.04L53.66 30.85L52.85 30.14L51.94 29.64L50.36 29.19L50.92 22.91L50.81 18.47L51.11 13.71L51 9.93L50.74 8.81L50.32 8.39L49.59 8.16L46.05 8.07L45.6 8.31L45.18 8.9L44.93 10.57L44.78 9.24L44.52 8.79L43.9 8.34L43.37 8.24L40.33 8.47L39.65 8.99L39.38 9.81L39.26 18.65L38.58 18.55L29.05 18.91L27.97 19.02L27.31 19.43L26.87 20.04L26.77 20.53L26.88 24.61L26.46 29.47L24.41 30.39L22.82 31.82L22.03 33.02L21.82 33.7L22.05 34.46L22.7 34.95L22.11 35.01L20.19 34.41L19.14 34.28L18.15 34.44L15.98 35.38L15.4 35.45L12.88 34.19L11.73 34L10.67 34.2L8.55 35.03L6.27 34.03L6.96 32.33L7.7 29.19L13.49 28.96L14.08 31.51L15.04 33.66L15.57 34.04L16.23 34.07L16.66 33.84L17.02 33.34L16.93 30.65L15.92 26.94L15.47 26.33L15.04 26.08L13.58 26.09L13.72 25.14L13.49 13.35L14.42 13L14.8 12.36L16.46 13.17L17.5 13.46L18.71 13.73L19.31 13.54L19.68 12.76L19.27 12L17.22 10.99L14.93 10.37L16.44 9.98L19.31 8.74L19.72 8.41L19.89 7.9L19.66 7.28L18.97 6.94L16.68 7.41L15.64 7.83L14.23 8.58L13.84 9.11L13.83 9.63L14.01 10L14.42 10.31L14.81 10.39L14.32 10.6L13.99 11.18L13.14 11.16L13.18 8.26L12.61 7.48L11.82 5L11.35 4.41L11.83 3.68L11.85 2.93L11.57 2.51L11.01 2.19L10.45 2.11L9.89 2.26L9.49 2.68L9.28 3.24L9.46 3.97L9.82 4.51L9.43 4.86L8.89 5.81L7.76 8.4L7.5 10.8L7.55 11.61L6.73 11.89L6.32 12.51L6.32 13.08L6.51 13.48L7.04 13.86L7.58 13.94L7.31 16.85L7.22 26.49L6.13 26.58L5.55 26.99L5.32 27.4L4.57 30.18L4.29 31.84L4.23 33.27ZM21.9 37.69L19.91 38.28L17.7 37.33L19.16 36.78ZM2.12 8.88L4.84 9.96L6.43 10.37L7.05 10.15L7.38 9.47L7.02 8.71L5.54 7.97L4.17 7.54L2.37 7.33L1.88 7.71L1.78 8.41Z',
    d: 'M11.4 3L11.14 2.75L10.75 2.58L10.36 2.57L10.02 2.72L9.79 3.05L9.73 3.27L9.83 3.68L10.05 4.12L10.24 4.23L10.51 4.24L11.02 4.1L11.23 3.87L11.41 3.51L11.45 3.19ZM9.8 5.12L8.87 6.86L8.46 8.11L8.2 8.51L7.94 10.83L8.04 11.96L7.2 12.15L7.01 12.24L6.76 12.58L6.73 12.79L6.76 13.01L7.01 13.35L7.2 13.44L8.07 13.52L7.76 16.86L7.8 19.24L7.66 21.61L7.61 26.04L7.73 26.9L6.33 26.98L6.07 27.11L5.87 27.31L5.74 27.57L5.67 27.99L5.09 29.95L4.88 30.95L4.74 31.91L4.72 33.47L4.98 33.83L5.41 33.97L5.63 33.93L5.99 33.67L6.53 32.19L6.84 30.52L7.35 28.76L13.83 28.5L14.51 31.37L15.29 33.18L15.54 33.52L15.73 33.62L16.16 33.62L16.5 33.37L16.63 32.97L16.53 31.04L15.99 28.74L15.52 27.14L15.37 26.86L15.15 26.64L14.88 26.5L14.57 26.45L13.07 26.56L13.27 25.14L13.19 18.68L13.02 16.3L13.03 13L14.14 12.65L14.35 12.36L14.35 12.01L14.26 11.85L13.98 11.64L12.65 11.58L12.79 9.96L12.74 8.38L12.6 8.07L12.24 7.79L11.8 6.17L11.3 4.98L11.13 4.81L10.65 4.65L10.18 4.81ZM10.29 7.71L10.59 7.13L10.94 7.72ZM9.59 11.44L9.84 9.44L11.03 9.47L11.04 9.96L11.31 11.38ZM9.85 26.04L9.68 21.61L9.9 19.24L10.01 16.86L10.22 14.83L10.3 13.5L11.03 13.43L11.09 16.3L11.31 19.02L11.23 25.14L11.5 26.63L9.73 26.76ZM16.47 7.97L14.48 8.95L14.28 9.22L14.25 9.39L14.36 9.71L14.63 9.91L14.97 9.91L16.28 9.56L17.23 9.2L19.24 8.27L19.41 8.03L19.41 7.73L19.24 7.49L18.95 7.39L17.45 7.68ZM2.28 8.41L2.49 8.56L4.36 9.31L6.31 9.9L6.6 9.9L6.84 9.73L6.91 9.59L6.91 9.3L6.74 9.06L5.37 8.38L4.74 8.13L2.61 7.75L2.37 7.83L2.22 8.03L2.22 8.29ZM14.52 11.66L14.64 11.77L16.01 12.48L16.63 12.75L17.29 12.94L18.73 13.28L19.03 13.19L19.21 12.94L19.21 12.63L19.03 12.38L17.07 11.41L16.43 11.18L15.11 10.85L14.78 10.85L14.64 10.92L14.45 11.18L14.42 11.35ZM45.85 16.88L45.56 16.67L44.77 16.53L44.56 16.57L44.4 16.73L44.09 17.33L44.01 17.7L44.18 17.91L44.71 18.19L45.07 18.24L45.59 18.16L45.81 18.03L45.91 17.81L45.93 17.27ZM49.84 29.57L50.09 27.98L50.17 25.6L50.47 22.89L50.36 20.51L50.36 18.47L50.62 14.73L50.67 12.35L50.48 9.3L50.34 9.02L50.11 8.79L49.83 8.65L49.19 8.56L47.5 8.48L46.17 8.51L45.92 8.63L45.72 8.83L45.49 9.39L45.42 11L44.53 11.03L44.37 9.45L44.2 9.11L43.98 8.88L43.7 8.74L43.39 8.69L40.53 8.87L40.25 9.01L40.03 9.24L39.88 9.52L39.83 9.83L39.8 16.26L39.69 19.16L38.59 19L29.42 19.34L28.09 19.45L27.63 19.75L27.41 19.97L27.27 20.24L27.22 20.55L27.33 24.62L26.87 29.04L26.94 29.81L26.16 30.02L25.25 30.43L24.66 30.76L23.88 31.37L23.18 32.09L22.43 33.23L22.31 33.46L22.27 33.72L22.31 33.98L22.43 34.22L22.61 34.4L22.85 34.52L23.11 34.57L23.37 34.52L24.17 34.01L25.39 32.89L26.2 32.31L26.81 32.04L27.46 31.85L28.8 31.61L30.49 31.44L34.57 31.28L38.31 31.28L40.69 31.14L45.11 31.04L47.15 31.18L49.52 31.54L50.49 31.77L51.36 32.19L53.35 33.84L53.65 33.99L53.85 34.03L54.24 33.9L54.48 33.57L54.48 33.16L53.67 31.65L53.31 31.13L52.59 30.5L51.74 30.04L51.13 29.81ZM39.61 20.97L39.2 27.48L39.24 29.07L32.53 29.34L30.49 29.36L28.8 29.5L28.9 28.7L29.18 21.41L36.56 21.31L38.59 21.19ZM41.31 29L41.38 26.8L41.7 22.38L41.87 16.6L41.88 10.81L42.49 10.78L42.66 12.06L42.94 12.63L43.16 12.85L43.44 13L43.74 13.04L46.16 12.83L46.44 12.78L46.7 12.65L46.9 12.45L47.17 11.99L47.21 10.27L48.49 10.44L48.5 12.69L48.59 15.41L48.46 20.51L48.48 22.55L48.22 24.92L48.16 25.94L48.21 28.32L48.38 29.42L45.79 29.17ZM36.72 24.54L36.57 24.38L36.3 24.27L35.62 24.26L35.25 24.4L35.06 24.57L35.01 24.93L35.16 25.33L35.3 25.49L35.93 25.92L36.18 25.99L36.57 25.76L36.88 25.33L36.92 25ZM32.38 24.68L32.14 24.43L31.65 24.29L31.29 24.27L31.05 24.39L30.7 24.78L30.62 25.03L30.96 25.79L31.12 25.94L31.36 25.99L32.03 25.91L32.36 25.77L32.45 25.45ZM7.67 37.05L8.56 37.21L9.14 37.14L9.76 36.96L11.3 36.22L11.74 36.11L11.97 36.13L12.44 36.29L13.46 36.89L14.32 37.3L15.28 37.52L15.65 37.52L16.62 37.32L18.48 36.47L18.78 36.36L19.17 36.32L19.89 36.5L21.46 37.14L22.06 37.27L22.71 37.29L23.63 37.09L25.21 36.48L25.93 36.35L26.62 36.51L28.51 37.3L29.46 37.48L30.43 37.35L32.34 36.6L33.01 36.43L33.68 36.59L35.24 37.26L35.91 37.42L36.55 37.49L37.52 37.33L38.17 37.1L39.4 36.53L40.09 36.35L40.8 36.51L42.7 37.21L43.63 37.3L44.54 37.1L46.06 36.35L46.82 36.14L47.16 36.15L47.6 36.27L49.51 36.97L50.41 37.09L51.64 36.95L52.96 36.64L54.77 35.8L54.88 35.69L54.98 35.39L54.88 35.1L54.77 34.98L54.47 34.89L51.4 35.42L50.41 35.48L49.71 35.28L47.82 34.45L46.82 34.32L45.83 34.5L43.98 35.39L43.6 35.51L43.3 35.51L42.93 35.42L41.02 34.7L40.09 34.56L39.16 34.7L37.28 35.48L36.55 35.63L35.81 35.49L34.23 34.88L33.32 34.71L33.01 34.72L32.14 34.93L30.32 35.84L29.77 36.01L29.46 36.02L28.66 35.76L26.83 34.78L26.2 34.61L25.59 34.56L24.63 34.71L22.74 35.41L22.39 35.48L22.01 35.45L20.07 34.85L19.5 34.75L18.85 34.75L17.99 34.97L16.46 35.68L15.65 35.91L15.34 35.9L14.83 35.75L13.02 34.74L12.7 34.61L12.1 34.48L11.74 34.45L10.79 34.63L9.23 35.33L8.56 35.49L7.91 35.28L6.04 34.42L5.06 34.25L3.73 34.44L2.43 34.91L1.04 35.72L0.79 36.07L0.75 36.29L0.89 36.7L1.24 36.95L1.46 36.99L2.98 36.61L4.28 36.13L4.73 36.02L5.25 36.02L5.84 36.2ZM13.94 38.14L12.57 38.9L12.44 39.03L12.32 39.39L12.35 39.57L12.57 39.88L12.93 39.99L13.44 39.89L14.42 39.61L15.4 39.25L16.22 39.09L16.72 39.15L17.07 39.27L18.94 40.12L19.8 40.3L20.12 40.3L20.98 40.14L22.54 39.49L23.35 39.3L23.83 39.36L25.44 39.91L26.91 40.26L27.19 40.17L27.36 39.93L27.38 39.79L27.36 39.64L27.19 39.4L25.23 38.37L24.26 38.03L23.7 37.92L23 37.9L22.43 38L20.82 38.58L20.12 38.74L19.43 38.61L17.56 37.76L16.6 37.53L16.22 37.51L15.26 37.66ZM38.2 40.12L38.84 40.39L39.76 40.58L40.13 40.58L41.04 40.43L42.03 40.1L43.65 39.15L43.9 38.86L43.9 38.6L43.75 38.39L43.51 38.31L40.98 39.09L40.43 39.21L39.77 39.24L38.93 38.98L37.11 38.08L36.58 37.97L35.9 37.96L35.02 38.12L34.05 38.45L32.69 39.13L32.52 39.37L32.5 39.51L32.59 39.79L32.82 39.96L32.97 39.98L35.41 39.31L36.24 39.23L36.99 39.45Z' },
  /* il Palazzo Comunale con la torre dell’orologio e il campanile di San Marco */
  Pordenone: { w: 56, h: 41, f: 'M5.26 35.42L2.85 35.46L1.14 35.72L0.47 36.36L0.46 37.13L0.8 37.62L1.14 37.81L2.89 38L7.3 37.57L15.1 37.32L17.83 37.38L24.96 36.97L31.4 37.42L40.53 37.18L52.48 37.73L54.71 37.46L55.05 37.29L55.36 36.87L55.41 36.5L55.22 36.01L54.8 35.71L52.55 35.25L48.53 34.9L48.71 33.79L48.99 27.32L48.75 15.07L48.75 13.36L48.92 12.74L48.5 10.45L45.47 0.95L44.87 0.51L44.24 0.36L43.74 0.45L43.11 0.94L40.66 6.99L39.22 11.26L39 13.29L39.44 13.92L40.11 14.16L40.09 20.34L39.44 27.49L39.54 34.69L36.99 34.79L37.11 33.77L37.15 25.58L36.81 20.78L36.56 20.02L35.87 19.51L35.12 19.42L30.33 19.77L27.38 19.67L27.37 11.38L27.29 10.93L26.93 10.37L27.18 8.22L27.02 6.05L26.73 5.66L26.38 5.49L25.89 5.5L25.44 5.8L25.22 6.23L24.83 8.37L22.05 5.79L20.93 5.39L20.02 5.72L17.27 8.72L16.79 6.04L16.37 5.73L15.99 5.68L15.54 5.84L15.21 6.25L14.9 8.72L15.09 10.7L14.77 11.25L14.48 13.36L14.46 19.42L9.45 19.9L6.78 20.01L6.04 20.26L5.65 20.67L5.42 21.42L4.94 27.15Z',
    d: 'M26.44 10.53L26.73 8.2L26.62 6.25L26.55 6.12L26.31 5.94L26.01 5.94L25.87 6.01L25.66 6.35L25.16 9.32L21.79 6.16L21.28 5.89L20.95 5.84L20.63 5.89L20.33 6.04L18.34 8.3L16.91 9.66L16.51 6.45L16.44 6.32L16.21 6.15L15.92 6.15L15.68 6.32L15.59 6.6L15.35 8.74L15.57 10.83L15.2 11.37L14.93 13.39L14.88 18.49L14.93 19.84L9.48 20.35L6.85 20.45L6.55 20.5L6.28 20.63L6.07 20.85L5.91 21.15L5.86 21.45L5.82 22.4L5.52 25.12L5.38 27.5L5.6 34.64L5.78 35.83L2.86 35.91L1.3 36.14L1.12 36.23L0.88 36.56L0.88 36.97L1.12 37.3L1.5 37.42L2.86 37.55L7.28 37.12L10 37.1L15.09 36.87L17.81 36.93L24.95 36.52L25.97 36.56L28.35 36.81L31.41 36.97L35.16 36.91L37.88 36.75L40.6 36.73L41.03 36.83L41.36 36.75L49.43 37.2L52.49 37.28L54.64 37.01L54.87 36.84L54.94 36.71L54.94 36.43L54.77 36.19L54.64 36.13L52.74 35.73L51.13 35.52L47.98 35.32L48.26 33.78L48.54 27.32L48.5 21.2L48.31 15.75L48.29 13.21L48.44 12.98L48.47 12.77L48.07 10.59L46.9 6.68L45.24 1.49L45.12 1.24L44.92 1.04L44.5 0.85L44.22 0.81L43.94 0.85L43.69 0.98L43.49 1.18L43.36 1.44L40.74 8.1L39.66 11.33L39.4 12.93L39.55 13.39L39.72 13.57L40.19 13.72L40.61 13.59L40.52 15.26L40.54 20.37L40.05 25.12L39.89 27.5L39.99 34.64L40.06 35.12L36.45 35.27L36.66 33.76L36.64 30.02L36.71 25.93L36.36 20.82L36.31 20.53L36.18 20.27L35.97 20.06L35.71 19.93L35.1 19.87L30.01 20.23L26.92 20.11L27.01 17.18L26.92 11.42L26.87 11.09L26.72 10.8ZM7.5 35.75L7.65 34.64L7.29 30.22L7.25 28.18L7.81 22.3L11.52 21.96L15.93 21.81L16.24 21.76L16.52 21.62L16.75 21.39L16.89 21.11L17 20.53L16.92 18.49L16.97 13.39L17.06 12.04L20.91 8.33L21.94 9.37L24.84 11.92L25.06 17.52L24.96 20.96L25 21.26L25.14 21.53L25.36 21.75L25.95 22.02L26.25 22.07L29.67 22.27L31.02 22.21L34.57 21.8L34.58 25.25L34.4 30.02L34.36 33.42L34.45 34.44L34.68 35.3L33.58 35.28L33.81 33.85L33.83 33.18L33.74 31.87L33.48 30.7L32.77 29.31L31.42 27.37L31.07 26.99L30.84 26.87L30.58 26.83L30.31 26.87L30.08 26.99L28.55 28.69L27.95 29.51L27.38 30.67L27.19 31.6L27.14 32.27L27.25 34.3L27.4 35.25L25.63 35.15L24.41 35.14L24.66 33.86L24.68 32.84L24.62 31.82L24.52 31.19L24.32 30.53L23.89 29.64L23.53 29.06L22.03 27.18L21.47 26.74L21.22 26.62L20.94 26.57L20.66 26.62L20.41 26.74L19.47 27.79L18.25 29.45L17.64 30.62L17.45 31.3L17.3 32.6L17.32 34.65L17.45 35.45L14.64 35.43L15.01 34.11L15.1 33.18L15.03 31.8L14.93 31.2L14.73 30.52L14.12 29.34L13.08 27.98L12.2 27.02L11.6 26.68L11.34 26.64L11.08 26.68L10.85 26.8L9.94 27.85L9.15 28.96L8.38 30.38L8.14 31.02L7.95 32.26L7.96 34.64L8.13 35.74ZM18.93 35.33L18.99 34.65L18.97 32.6L19.11 31.47L19.34 30.85L19.59 30.42L20.2 29.59L20.92 28.75L22.18 30.46L22.67 31.43L22.85 32.5L22.89 33.86L23.01 35.2ZM9.49 35.72L9.58 34.64L9.5 32.26L9.59 31.49L9.81 30.84L10.19 30.14L10.79 29.3L11.35 28.66L12.67 30.4L13.06 31.06L13.3 31.72L13.44 32.34L13.52 33.18L13.5 35.48L9.66 35.72ZM41.59 11.95L43.75 6.22L44.28 4.47L45.34 7.9L46.2 11.2L46.55 11.89L43.13 12.28L41.39 12.35ZM43.09 18.77L44.79 18.72L46.25 18.46L46.37 21.2L46.26 26.98L46.46 31.06L46.42 34.12L46.56 35.29L42.01 35.13L42.09 34.3L41.95 27.84L42.51 21.72L42.55 20.37L42.49 18.73ZM46.15 17.11L44.79 17.03L42.45 17.13L42.43 14.18L44.14 14.07L46.04 14.04L46.03 15.41ZM28.78 35.26L28.85 32.27L28.89 31.85L29.07 31.22L29.58 30.28L30.57 29L31.65 30.54L32.07 31.49L32.25 32.52L32.3 33.85L32.44 35.28ZM17.91 14.06L17.83 14.69L17.94 15.65L18.31 16.54L18.51 16.81L19.21 17.46L20.05 17.92L20.38 18.02L21 18.09L21.61 18.02L22.28 17.8L22.8 17.49L23.22 17.05L23.5 16.53L23.67 15.92L23.86 15.75L23.95 15.56L24.03 15.15L24.01 14.56L23.8 13.84L23.51 13.3L23.29 13.01L22.83 12.59L21.94 12.17L21.34 12.04L20.62 12.01L19.67 12.25L18.82 12.73L18.36 13.16L18.03 13.71ZM19.7 15.45L19.58 15.01L19.56 14.69L19.63 14.33L19.81 14.09L20.1 13.88L20.52 13.69L20.98 13.63L21.73 13.81L22.11 14.09L22.45 14.51L22.31 14.76L22.18 15.4L22.01 15.82L21.78 16.15L21.43 16.32L21 16.37L20.58 16.28L19.99 15.85ZM45.13 15.35L44.74 14.94L44.47 14.84L43.97 14.8L43.73 14.86L43.59 15.01L43.43 15.44L43.4 15.78L43.46 15.97L43.68 16.2L44 16.34L44.36 16.39L44.65 16.29L45.04 15.96L45.23 15.6Z' },
  /* il castello merlato sul colle */
  Gorizia: { w: 56, h: 41, f: 'M11.17 27.91L7.78 30.71L5.17 32.28L1.79 34.67L0.42 36.06L0.35 36.55L0.57 37.17L1.07 37.54L1.56 37.62L3.38 36.86L9.57 33.21L13.33 30.23L14.98 29.16L20.86 27.74L24.88 27.26L37.41 27.54L40.66 28.17L42.14 28.73L43.56 29.54L50.87 35.04L54.07 37.03L54.94 37.13L55.38 36.82L55.59 36.42L55.44 35.59L53.91 33.87L48.01 29.27L48.39 26.9L48.53 20.74L48.45 17.99L48.14 17.09L47.4 16.57L45.12 16.25L44.59 16.34L43.89 16.85L43.18 16.2L42.37 15.96L39.73 16.3L39.08 16.78L38.74 17.46L38.98 13.42L38.71 12.37L36.22 9.87L33.35 7.52L33.42 6.8L35.4 6.41L37.39 5.56L38.1 4.63L38.12 3.9L37.37 2.82L36.09 2.25L34.39 1.79L32.67 1.59L32.16 1.75L31.79 2.08L31.19 4.65L31.08 7.89L28.13 10.74L26.29 12.64L26.07 13.04L26.03 18.85L25.84 21.17L25.67 21.16L25.69 20.5L25.48 19.84L24.78 19.29L22.14 19.15L21.31 19.43L21.34 16.94L20.99 16.27L20.24 15.73L17.64 15.41L16.91 15.63L16.23 16.12L15.52 15.58L14.61 15.54L12.58 15.93L11.9 16.41L11.52 17.39L11.65 21.11L11.12 25.85Z',
    d: 'M33.01 6.42L35.27 5.97L36.25 5.63L37.11 5.22L37.58 4.68L37.72 4.24L37.68 4.01L37.33 3.39L37.16 3.22L36.28 2.8L35.3 2.47L34.3 2.23L32.74 2.03L32.37 2.16L32.13 2.37L32.06 2.52L31.63 4.72L31.5 7.44L31.55 8.06L28.46 11.05L26.61 12.96L26.49 13.2L26.44 13.47L26.48 18.86L26.24 21.64L25.25 21.6L25.2 20.29L25.08 20.04L24.88 19.84L24.62 19.71L24.34 19.67L23.82 19.73L22.16 19.6L21.87 19.64L21.6 19.78L21.39 19.99L21.25 20.26L21.03 21.37L20.68 21.41L20.82 20.78L20.96 17.4L20.91 17.05L20.65 16.56L20.4 16.31L20.08 16.15L17.71 15.85L17.36 15.91L17.11 16.03L16.8 16.19L16.55 16.44L16.39 16.76L16.28 18.12L16.17 18.13L16.11 17.32L15.97 16.61L15.84 16.34L15.63 16.13L15.36 16L15.07 15.95L14.35 16.03L12.7 16.37L12.44 16.5L12.14 16.87L12.01 17.13L11.97 17.41L12.1 19.77L12.1 21.13L11.96 23.16L11.55 26.22L11.53 27.24L11.66 28.12L10.66 28.88L8.86 30.46L8.04 31.07L5.42 32.66L2.09 35L0.92 36.07L0.79 36.48L0.92 36.89L1.27 37.14L1.7 37.14L3.16 36.47L4.93 35.45L9.61 32.64L10.43 32.03L13.06 29.87L13.9 29.27L14.81 28.75L16.12 28.33L20.77 27.3L23.18 26.94L24.87 26.81L27.6 26.97L32.35 26.89L37.44 27.09L38.83 27.26L41.11 27.84L42.34 28.33L43.81 29.17L50.85 34.48L52.53 35.65L54.43 36.71L54.61 36.74L54.94 36.63L55.07 36.51L55.17 36.17L55.07 35.84L53.59 34.19L47.4 29.37L47.59 29.09L47.67 28.77L47.94 26.86L47.9 25.5L48.08 20.4L48.01 18.06L47.94 17.66L47.79 17.37L47.57 17.15L47.28 17L45.09 16.69L44.79 16.74L44.43 16.94L44.22 17.15L44.08 17.42L43.94 18.81L43.76 18.8L43.66 17.38L43.53 17.12L42.95 16.59L42.69 16.45L42.4 16.41L39.9 16.72L39.63 16.85L39.43 17.06L39.12 17.72L39.07 18.01L39.26 21.77L38.5 21.66L38.29 17.52L38.32 16.16L38.53 13.44L38.44 12.83L38.31 12.57L38.06 12.31L35.92 10.2L32.86 7.75ZM26.01 23.37L25.87 24.8L24.19 24.93L18.5 25.77L14.82 26.55L14.16 26.75L13.39 27.08L13.42 25.54L13.71 23.16L13.86 21.13L13.83 18L14.16 17.93L14.07 19.32L14.12 19.66L14.28 19.96L14.51 20.19L14.81 20.35L15.15 20.4L17.09 20.3L17.71 20.21L18.03 20.05L18.28 19.8L18.44 19.48L18.54 18.2L18.63 18.21L18.59 20.78L18.78 22.79L18.92 23.21L19.27 23.47L19.49 23.5L19.89 23.38L21.05 23.54L21.71 23.54L22.24 23.46L22.53 23.31L22.76 23.08L22.91 22.79L23.02 21.53L23.4 21.54L23.43 22.11L23.6 22.86L23.73 23.13L23.94 23.34L24.21 23.47L24.98 23.55ZM27.8 24.79L28.21 18.86L28.22 13.82L32.46 9.78L34.83 11.69L36.69 13.51L36.49 16.5L36.32 22.96L36.34 23.98L36.49 25.01L34.73 24.86L32.01 24.75L29.97 24.72ZM38.25 25.26L38.43 24.32L38.46 23.63L38.85 23.64L39.86 23.49L40.16 23.56L40.4 23.52L40.78 23.25L40.88 23.04L41.14 21.44L40.99 18.42L41.88 18.32L41.86 19.69L41.9 19.98L42.03 20.23L42.24 20.44L42.5 20.57L42.78 20.62L44.54 20.69L45.07 20.58L45.33 20.45L45.53 20.24L45.66 19.99L45.8 18.82L45.92 18.85L45.96 26.18L46.05 27.16L46.36 28.54L44.97 27.56L43.22 26.69L41.66 26.13ZM33.81 3.74L34.81 3.96L35.76 4.24L34.49 4.67L33.13 5.25L33.19 4.72L33.17 3.52ZM33.34 16.58L33.24 16.35L33.01 16.21L32.29 16.09L31.93 16.16L31.75 16.35L31.57 16.74L31.54 17.07L31.62 17.37L31.81 17.63L32.15 17.77L32.72 17.8L33.08 17.69L33.29 17.41Z' } };
const CAPO = [['Udine', 13.2358, 46.0634], ['Trieste', 13.7677, 45.6501], ['Pordenone', 12.6601, 45.9544], ['Gorizia', 13.6253, 45.9454]].map(([n, lo, la]) => {
  const el = document.createElement('div'), a = CAPOD[n] || CARTA.citta; el.className = 'capo is-via';
  el.innerHTML = (a ? `<svg class="capo-d${a.f ? ' is-c' : ''}" viewBox="0 0 ${a.w} ${a.h}" aria-hidden="true">${a.f ? `<path class="capo-f" d="${a.f}"/>` : ''}<path d="${a.d}" fill="currentColor" fill-rule="evenodd"/></svg>` : '') + `<span class="capo-n">${n}</span>`;
  return { n, ll: [lo, la], el, mk: new maplibregl.Marker({ element: el, anchor: 'top-left' }).setLngLat([lo, la]).addTo(map), dx: 0, dy: 0 }; });
/* grandezza del nome di un capoluogo: da lontano già ben più grande di una cittadina (che sta sui 13-14 px), poi cresce con lo zoom */
const capoPx = z => { const S = [[6.2, 19], [6.9, 21], [8, 24], [10, 29], [12.6, 33]]; if (z <= S[0][0]) return S[0][1];
  for (let i = 1; i < S.length; i++) if (z <= S[i][0]) return Math.round(S[i - 1][1] + (z - S[i - 1][0]) / (S[i][0] - S[i - 1][0]) * (S[i][1] - S[i - 1][1])); return S[S.length - 1][1]; };
const rc = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0.5 && r.height > 0.5 ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
const ovl = (a, b, pad = 0) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l) - pad) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t) - pad);
const GIRI = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
let dotIds = [], dotsK = '', ingombriK = '', ordinaT = 0;
const spinte = {};   /* di quanto è scostato ogni pin che sta fuori dai mucchi, per non farlo saltare a ogni ridisegno */
function ordina() {
  const M = map.getContainer().getBoundingClientRect(); if (M.width < 50) return;
  const z = map.getZoom(), fermi = [], molli = [];
  markers.forEach(m => m.getElement().classList.remove('is-giu', 'no-h'));
  /* 1 · quello che non si tocca: eventi e mucchi, il posto scelto, i preferiti, il segnaposto «tu», le note */
  const eventi = markers.filter(m => m._g && (!m._g.place || m._g.solo)), timbri = markers.filter(m => m._g && m._g.place && !m._g.solo);
  /* il foglietto di un evento è più grande della sua scatola: ha il bordo, l'ombra netta e la testa della puntina che sporge sopra */
  const largo = (x, r) => { if (!x.matches('.sf-pin, .sf-cluster, .poi-art, .favp')) return r; const su = x.matches('.sf-pin') ? parseFloat(getComputedStyle(x).fontSize) * .66 + 1 : 6; return { l: r.l - 6, t: r.t - su, r: r.r + 7, b: r.b + 6 }; };
  /* 0 · il proprio pin e i preferiti restano fuori dai mucchi, così non spariscono dentro un numero. Se però finiscono sopra un mucchio
     o un altro pin si scostano di lato quel tanto che basta, come una puntina messa accanto: da lontano sono pochi chilometri,
     da vicino non serve più e tornano al loro posto */
  { const PEZZI = '.sf-pin, .sf-cluster, .poi-art, .favp, .sf-pin__state, .sf-pin__title, .pin-n', pezzi = m => [...m.getElement().querySelectorAll(PEZZI)].map(x => { const r = rc(x); return r && largo(x, r); }).filter(Boolean);
    eventi.filter(m => m._g.solo && m._g.items[0].id !== selected).forEach(m => { const id = m._g.items[0].id; m.setOffset([0, -8]); const miei = pezzi(m); if (!miei.length) return;
      const altri = eventi.filter(o => o !== m).flatMap(pezzi), prima = spinte[id] || [0, 0];
      const urto = (dx, dy) => miei.reduce((n, r) => n + altri.reduce((k, o) => k + ovl({ l: r.l + dx, t: r.t + dy, r: r.r + dx, b: r.b + dy }, o), 0), 0);
      if (!urto(0, 0)) { delete spinte[id]; return; }
      let best = [0, 0, urto(0, 0) * 10];
      GIRI.forEach(([ux, uy]) => { for (let k = 1; k <= 7; k++) { const dx = ux * k * 8, dy = uy * k * 8, c = urto(dx, dy) * 10 + Math.hypot(dx, dy) - (dx === prima[0] && dy === prima[1] ? 5 : 0); if (c < best[2]) best = [dx, dy, c]; } });
      spinte[id] = [best[0], best[1]]; m.setOffset([best[0], best[1] - 8]); }); }
  eventi.forEach(m => m.getElement().querySelectorAll('.sf-pin, .sf-cluster, .poi-art, .favp, .sf-pin__state, .sf-pin__title, .pin-n').forEach(x => { const r = rc(x); if (r) fermi.push({ ...largo(x, r), o: m }); }));
  { const d = rc(meEl), t = meEl.querySelector('span'); if (d) fermi.push(d);   /* la scritta «tu · …» sparisce se un evento le sta sopra */
    if (t) { t.style.visibility = ''; meEl.classList.remove('is-su'); let r = rc(t); const sotto = x => fermi.some(o => o.o && ovl(x, o, 1) > 0);
      if (r && sotto(r)) { meEl.classList.add('is-su'); r = rc(t); if (r && sotto(r)) { meEl.classList.remove('is-su'); t.style.visibility = 'hidden'; r = null; } }
      if (r) fermi.push(r); } }
  document.querySelectorAll('#map .tape-m span').forEach(x => { const r = rc(x); if (r) fermi.push(r); });   /* le puntine rosa sul bordo del foglio */
  markEls.forEach(m => { const r = rc(m.getElement()); if (r) { const cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2; fermi.push({ l: cx - 6, r: cx + 6, t: cy - 6, b: cy + 6, nota: 1 }); } });
  /* l'hashtag sotto un pin resta solo se non finisce sopra un altro evento */
  eventi.forEach(m => { const h = m.getElement().querySelector('.pin-h'), r = rc(h); if (!r) return;
    if (fermi.some(o => o.o !== m && !o.nota && ovl(r, o, 1) > 0)) m.getElement().classList.add('no-h'); else fermi.push({ ...r, o: m, h: 1 }); });
  /* i comandi appoggiati sopra la mappa: un nome non ci deve finire sotto */
  document.querySelectorAll('#count, #masc, #leg, #spinta, #scarica, #caffe, #quiB, #dock .scrib, #add, #rail, #addMenu:not([hidden]), .maplibregl-ctrl-top-right, .maplibregl-ctrl-bottom-left, #side .top, #days, #cats, #side .tabs').forEach(x => { const r = rc(x); if (r && ovl(r, { l: M.left, t: M.top, r: M.right, b: M.bottom }) > 0) molli.push(r); });
  /* v46.1 · il tondo «+» del pulsante attacca si muove (salta all'ingresso, si alza al passaggio del mouse): si conta dov'è da fermo */
  { const a = rc($('add')); if (a && ovl(a, { l: M.left, t: M.top, r: M.right, b: M.bottom }) > 0) { const cx = (a.l + a.r) / 2; molli.push({ l: cx - 17, r: cx + 17, t: a.t - 17, b: a.t + 17 }); } }
  /* v45 · e nemmeno un hashtag: se finisce sotto un comando si toglie */
  for (let i = fermi.length - 1; i >= 0; i--) { const o = fermi[i]; if (o.h && molli.some(k => ovl(o, k, 1) > 0)) { o.o.getElement().classList.add('no-h'); fermi.splice(i, 1); } }
  const tR = timbri.map(m => ({ m, r: rc(m.getElement().querySelector('.poi-art, .favp') || m.getElement()) })).filter(x => x.r);
  /* 2 · i capoluoghi */
  const px = capoPx(z), casette = z < 11.2, pieni = [];
  CAPO.forEach(c => { c.el.style.setProperty('--capo', px + 'px'); c.el.classList.toggle('no-d', !casette); c.el.classList.remove('is-via'); });
  const metti = ordine => { pieni.length = 0; ordine.forEach(c => { c.el.classList.remove('is-via'); c.el.classList.toggle('no-d', !casette); c.stretto = false;
    const p = map.project(c.ll), X = M.left + p.x, Y = M.top + p.y; c.box = null;
    /* fuori dallo schermo non serve; e da molto vicino nemmeno: sei dentro la città, lì contano strade e posti */
    if (z >= 12.6 || X < M.left - 40 || X > M.right + 40 || Y < M.top - 40 || Y > M.bottom + 40) { c.el.classList.add('is-via'); return; }
    /* la città è finita sotto un comando (la testata, il pulsante attacca, le schede in basso): il suo nome da solo non direbbe niente */
    if (molli.some(o => X > o.l && X < o.r && Y > o.t && Y < o.b)) { c.el.classList.add('is-via'); return; }
    /* v39 · il nome resta vicino alla sua città: al massimo una settantina di pixel. Un nome finito lontano non dice più
       dov'è la città. Se con le casette non trova posto prova col solo nome, che è più piccolo; se nemmeno così, sparisce */
    const w = c.el.offsetWidth, d = c.el.querySelector('.capo-d');
    const prova = conD => { c.el.classList.toggle('no-d', !conD); const h = c.el.offsetHeight, dr = conD && d ? d.getBoundingClientRect() : null, dw = dr ? dr.width : 0, dh = dr ? dr.height : 0;
      /* di base: le casette sopra il punto e il nome appena sotto, come nella cartina */
      const bx = -w / 2, by = conD ? -dh : 3;
      const pezzi = (dx, dy) => { const l = X + bx + dx, t = Y + by + dy; return [{ l, t: t + dh, r: l + w, b: t + h }].concat(dh ? [{ l: l + w / 2 - dw / 2, t, r: l + w / 2 + dw / 2, b: t + dh }] : []); };
      const costo = (dx, dy) => { let s = Math.hypot(dx, dy) * 1.2 - (dx === c.dx && dy === c.dy ? 6 : 0), duro = 0, taglio = 0, sotto = 0;
        pezzi(dx, dy).forEach(b => {
          fermi.forEach(o => { const a = ovl({ l: b.l - 3, t: b.t - 1, r: b.r + 3, b: b.b + 1 }, o, 1); s += a * (o.nota ? 15 : 100); if (!o.nota) duro += a; });   /* un filo d'aria: il nome non deve nemmeno sfiorare un foglietto */
          pieni.forEach(o => { const a = ovl(b, o); s += a * 100; duro += a; });
          molli.forEach(o => { const a = ovl(b, o); s += a * 40; sotto += a; });   /* v46 · sotto un comando = coperto */
          tR.forEach(o => { const a = ovl(b, o.r, 2); s += a * (z >= 10 ? 60 : 0.05); if (z >= 10) duro += a; });
          const fuori = (Math.max(0, M.left + 3 - b.l) + Math.max(0, b.r - M.right + 3)) * (b.b - b.t) + (Math.max(0, M.top + 3 - b.t) + Math.max(0, b.b - M.bottom + 3)) * (b.r - b.l);   /* tagliato dal bordo dello schermo = coperto */
          s += fuori * 100; taglio += fuori; });
        return [s, duro, taglio, sotto]; };
      let best = [0, 0, ...costo(0, 0)];
      /* v46.1 · tutti i posti lì attorno, non solo le otto direzioni; il nome resta attaccato alla città: tra il punto e la scritta al massimo 40 px */
      const tenta = (dx, dy) => { const q = pezzi(dx, dy)[0]; if (Math.hypot(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > 40) return;
        const [s, duro, taglio, sotto] = costo(dx, dy); if (s < best[2]) best = [dx, dy, s, duro, taglio, sotto]; };
      for (let ix = -8; ix <= 8; ix++) for (let iy = -6; iy <= 6; iy++) if (ix || iy) tenta(ix * 14, iy * 11);
      if (c.dx || c.dy) tenta(c.dx, c.dy);   /* il posto di prima: se va ancora bene il nome non si muove */
      /* poi di fino attorno al posto trovato: toglie gli ultimi sfioramenti e riavvicina il nome alla città */
      { const gx = best[0], gy = best[1]; for (let fx = -9; fx <= 9; fx += 3) for (let fy = -9; fy <= 9; fy += 3) if (fx || fy) tenta(gx + fx, gy + fy); }
      return { best, bx, by, pezzi, ok: best[3] <= (conD ? 8 : 40) && best[4] <= 30 && best[5] <= (conD ? 30 : 120) }; };   /* v46 · col disegno solo se sta pulito; il solo nome può sfiorare un comando, non finirci sotto */
    let P = prova(casette); if (!P.ok && casette) P = prova(false);
    /* un nome coperto o mozzato dal bordo dello schermo non si mostra: meglio niente che mezzo nome */
    if (!P.ok) { c.el.classList.add('is-via'); c.stretto = true; return; }
    c.dx = P.best[0]; c.dy = P.best[1]; c.mk.setOffset([Math.round(P.bx + c.dx), Math.round(P.by + c.dy)]);
    c.box = P.pezzi(c.dx, c.dy); pieni.push(...c.box.map(b => ({ l: b.l - 6, t: b.t - 3, r: b.r + 6, b: b.b + 4 })));   /* un po' d'aria attorno: niente deve toccare il nome */
  }); return ordine.filter(c => c.stretto).length; };
  /* v39 · chi viene messo per primo si prende il posto migliore. Se così un nome resta senza posto si riprova mettendo prima quello,
     e si tiene il giro che ne lascia fuori di meno */
  { const fuori = metti(CAPO); if (fuori) { const st = CAPO.filter(c => c.stretto); if (metti([...st, ...CAPO.filter(c => !st.includes(c))]) >= fuori) metti(CAPO); } }
  /* 3 · i nomi delle zone: si spostano di poco; se il nome non ha posto spariscono, se manca posto solo al disegno resta il nome */
  ZONE.forEach(a => { a.el.classList.remove('is-via', 'no-d'); a.mk.setOffset([0, 0]); });
  ZONE.forEach(a => { if (z < 6.8) { a.el.classList.add('is-via'); return; }   /* col Friuli piccolo così non c'è posto per i nomi delle zone */
    const s0 = rc(a.el.querySelector('span')); if (!s0) return; const d0 = rc(a.el.querySelector('.area-d'));
    const sh = (r, dx, dy) => ({ l: r.l + dx, r: r.r + dx, t: r.t + dy, b: r.b + dy });
    const costo = (dx, dy) => { const S = sh(s0, dx, dy), D = d0 && sh(d0, dx, dy); let s = Math.hypot(dx, dy), nome = 0, dis = 0;
      [...fermi, ...pieni].forEach(o => { if (o.nota) return; nome += ovl(S, o, 1); if (D) dis += ovl(D, o, 1); });
      tR.forEach(o => { s += (ovl(S, o.r, 2) + (D ? ovl(D, o.r, 2) : 0)) * 0.05; });
      nome += (Math.max(0, M.left + 2 - S.l) + Math.max(0, S.r - M.right + 2)) * (S.b - S.t);   /* un nome tagliato dal bordo dello schermo è come coperto */
      molli.forEach(o => { nome += ovl(S, o); if (D) dis += ovl(D, o); });   /* e così uno finito sotto un comando */
      return [s + nome * 100 + dis * 12, nome, dis]; };
    let best = [0, 0, ...costo(0, 0)];
    GIRI.forEach(([ux, uy]) => { for (let k = 1; k <= 3; k++) { const dx = ux * k * 13, dy = uy * k * 11, c = costo(dx, dy); if (c[0] < best[2]) best = [dx, dy, ...c]; } });
    if (best[3] > 12) { a.el.classList.add('is-via'); return; }
    a.mk.setOffset([best[0], best[1]]); pieni.push(sh(s0, best[0], best[1]));
    if (d0) { if (best[4] > 12) a.el.classList.add('no-d'); else pieni.push(sh(d0, best[0], best[1])); }
  });
  /* 4 · i timbri dei posti: in ordine d'importanza, resta chi non tocca niente di più importante né un timbro già messo */
  const tenuti = [], giu = [];
  tR.forEach(({ m, r }) => { const cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2, rad = (r.r - r.l) / 2;
    const tocca = [...fermi, ...pieni].some(o => !o.nota && ovl(r, o, 2) > 0) || tenuti.some(o => Math.hypot(o.cx - cx, o.cy - cy) < o.rad + rad - 1) || molli.some(o => ovl(r, o, 1) > 0);   /* v44.2 · o un comando sopra la mappa */
    if (tocca) { m.getElement().classList.add('is-giu'); m._g.items.forEach(e => giu.push(e.id)); } else tenuti.push({ ...r, cx, cy, rad }); });
  /* i puntini: i posti minori da lontano, più i timbri che non hanno trovato posto. Sono simboli della cartina messi per ultimi:
     dove c'è un nome, un pin o un timbro il puntino non si disegna */
  if (map.getLayer('poi-dots')) { const ids = [...new Set([...dotIds, ...giu])], k = ids.join(); if (k !== dotsK) { dotsK = k; map.setFilter('poi-dots', ['in', ['get', 'id'], ['literal', ids]]); } }
  /* 5 · la cartina deve sapere dove stanno queste cose, per non scriverci sotto i suoi nomi */
  const src = map.getSource('ingombri');
  if (src) { const F = [], put = r => { const w = r.r - r.l, h = r.b - r.t, s = Math.max(8, Math.min(w, h)), nx = Math.max(1, Math.round(w / s)), ny = Math.max(1, Math.round(h / s));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const q = map.unproject([r.l + (i + .5) * w / nx - M.left, r.t + (j + .5) * h / ny - M.top]);
        F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+q.lng.toFixed(5), +q.lat.toFixed(5)] }, properties: { s: +(Math.max(w / nx, h / ny) / 8).toFixed(2) } }); } };
    [...fermi.filter(o => !o.nota), ...pieni, ...tenuti].forEach(put);
    const k = JSON.stringify(F.map(f => [f.geometry.coordinates, f.properties.s])); if (k !== ingombriK) { ingombriK = k; src.setData({ type: 'FeatureCollection', features: F }); } }
}
const riordina = () => { try { quiPos(); ordina(); testa(); } catch (e) { console.warn('ordine della mappa:', e.message); } };
const ordinaPoi = () => { cancelAnimationFrame(ordinaT); ordinaT = requestAnimationFrame(riordina); };
/* dopo un ridisegno i pin entrano, crescono, si assestano e i caratteri finiscono di arrivare: si rimisura anche a cose ferme */
let ordinaDopo = 0;
const riordinaTutto = () => { riordina(); clearTimeout(ordinaDopo); ordinaDopo = setTimeout(ordinaPoi, 420); };
map.on('moveend', ordinaPoi); map.on('resize', ordinaPoi);
document.fonts?.ready?.then(ordinaPoi); document.fonts?.addEventListener?.('loadingdone', ordinaPoi);
map.once('load', () => { setTimeout(ordinaPoi, 1500); setTimeout(ordinaPoi, 2800); });
/* la vista di partenza su telefono: finché nessuno muove la mappa e non c'è una scheda aperta, il Friuli sta sopra i comandi in basso.
   Alla partenza la striscia «da non perdere» non c'è ancora, quindi il margine si rimisura a ogni ridisegno */
let padOra = pad0, casaK = '', mossa = false; map.on('movestart', e => { if (e.originalEvent) mossa = true; });
const casa = () => { if (mossa || selected) return;
  /* v44.2 · su PC la vista di partenza si tocca solo se serve posto in alto per un foglietto */
  if (wide.matches) { if (suPiu === suOra) return; suOra = suPiu; map.fitBounds([[12.3, 45.55], [13.95, 46.67]], { padding: { top: 40 + suPiu, bottom: 92, left: 40, right: 48 }, animate: false }); return; }
  const b = padSotto(), k = innerWidth + 'x' + innerHeight; if (Math.abs(b - padOra) <= 6 && k === casaK && suPiu === suOra) return; padOra = b; casaK = k; suOra = suPiu;
  map.fitBounds([[12.3, 45.55], [13.95, 46.67]], { padding: { top: Math.round(($('count')?.getBoundingClientRect().bottom || 196) + 4 + suPiu), bottom: b, left: 10, right: 16 }, animate: false }); };
/* v44.2 · un foglietto sta tutto sopra il suo punto: alla vista di partenza quelli più a nord possono finire sotto i comandi in alto
   (il conto, Condividi, Scarica, la legenda, su telefono la testata). Se succede il Friuli si inquadra più in basso di quel tanto;
   la misura cresce soltanto e si ferma a 72 px, così la mappa non va su e giù e il giro finisce sempre */
function testa() { if (mossa || selected || suPiu >= 72) return;
  const M = map.getContainer().getBoundingClientRect(), su = [$('count'), $('spinta'), $('scarica'), $('leg'), ...(wide.matches ? [] : [$('cats'), $('days')])].map(rc).filter(o => o && o.b > M.top && o.t < M.bottom); if (!su.length) return;
  let serve = 0;
  markers.forEach(m => { if (!m._g || (m._g.place && !m._g.solo)) return; m.getElement().querySelectorAll('.sf-pin, .sf-cluster').forEach(x => { const r = rc(x); if (!r) return;
    const t = r.t - (x.matches('.sf-pin') ? parseFloat(getComputedStyle(x).fontSize) * .66 + 1 : 6), l = r.l - 6, d = r.r + 7;
    su.forEach(o => { if (d > o.l && l < o.r && r.b > o.t && t < o.b + 2) serve = Math.max(serve, o.b + 2 - t); }); }); });
  if (serve < 1.5) return; suPiu = Math.min(72, suPiu + Math.max(3, Math.ceil(serve))); casa(); }
/* la striscia in basso cambia altezza quando arrivano i caratteri o i foglietti, e il telefono cambia misura quando il browser
   mostra o nasconde le sue barre: in tutti e due i casi il Friuli si rimette al suo posto (se nessuno ha ancora mosso la mappa) */
if (window.ResizeObserver) new ResizeObserver(() => { casa(); ordinaPoi(); }).observe($('dock'));
map.on('resize', casa);
const zoomTag = () => { $('map').dataset.z = Math.floor(map.getZoom()); };
map.on('zoom', zoomTag); zoomTag();
/* v37: il puntino di un posto, un cerchietto di carta col bordo del colore del posto */
const dotImg = col => { const S = 12, cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const c = cv.getContext('2d'); c.scale(2, 2);
  c.beginPath(); c.arc(S / 2, S / 2, 4, 0, 7); c.fillStyle = '#FBF8EE'; c.fill(); c.lineWidth = 1.9; try { c.strokeStyle = col; } catch (e) {} c.stroke();
  return { width: S * 2, height: S * 2, data: new Uint8Array(c.getImageData(0, 0, S * 2, S * 2).data.buffer) }; };
map.on('styleimagemissing', e => { if (map.hasImage(e.id)) return; const im = e.id.startsWith('dot-') ? dotImg(e.id.slice(4)) : PAT[e.id] ? pat(e.id) : MANO[e.id] ? mano(e.id) : null; if (im) map.addImage(e.id, im, { pixelRatio: 2 }); });
/* i segni della cartina si caricano subito: il retino dei campi sta sul fondo, e un fondo non chiede da solo il disegno che gli manca */
map.once('style.load', () => Object.keys(MANO).forEach(id => { if (map.hasImage(id)) return; const im = mano(id); if (im) map.addImage(id, im, { pixelRatio: 2 }); }));
map.on('zoomend', () => { drawPins(visible()); drawMarks(); riordinaTutto(); });
map.once('load', () => { const a = document.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); });
map.on('click', ev => { addMenu(false);
  if ($('place').classList.contains('is-on')) return;
  const f = map.getLayer('poi-dots') && map.queryRenderedFeatures([[ev.point.x - 11, ev.point.y - 11], [ev.point.x + 11, ev.point.y + 11]], { layers: ['poi-dots'] })[0];
  if (f) return open(f.properties.id);
  if (selected) close(true); });
function focusOn(e) {
  const r = map.getContainer().getBoundingClientRect();
  const o = { center: e.ll, zoom: Math.max(map.getZoom(), 13.2), offset: wide.matches ? [Math.min(210, r.width / 4), 0] : [0, ((document.querySelector('header').getBoundingClientRect().bottom + (document.querySelector('.sf-sheet')?.getBoundingClientRect().top ?? r.height * 0.5)) / 2 + 14) - r.height / 2] };
  calm.matches ? map.jumpTo(o) : map.easeTo({ ...o, duration: 500 });
}

/* ---------- scheda evento ---------- */
let full = false, fresh = null;
/* ---------- cronologia: una scheda aperta è un passo indietro del telefono; eventi e posti hanno il loro indirizzo (#id) ---------- */
let hOn = false, hBack = 0, hWant = null;   // nostro passo in cima · «indietro» nostri in arrivo · scheda che aspetta il suo passo
let back = null;                            // da dove si è aperta la scheda su telefono: { v, y }
const hBase = () => location.pathname + location.search;
const hUrl = id => id ? '#' + encodeURIComponent(id) : hBase();
/* arrivando da un link la scheda deve trovare il suo foglietto sulla mappa: si va al giorno dell'evento */
const showDay = e => { if (!isFinite(e.e) || visible().some(x => x.id === e.id)) return; const k = dayOff(Math.max(e.s, Date.now()) - 6 * H); when = k > 6 ? 'later' : Math.max(0, k); drawDays(); render(); };
const linkId = () => { const e = selected && byId(selected); return e && hasLink(e) ? e.id : null; };
function hOpen(id) {
  try { if (hBack) { hWant = { id }; return; }
    if (hOn) history.replaceState({ sf: 1 }, '', hUrl(id)); else { history.pushState({ sf: 1 }, '', hUrl(id)); hOn = true; } } catch (err) { /* cronologia non disponibile: l'app va lo stesso */ }
}
function hClose() { hWant = null; if (!hOn) return; hOn = false; try { hBack++; history.back(); } catch (err) { hBack = 0; } }
addEventListener('popstate', () => {
  if (hBack) { hBack--; if (!hBack && hWant) { const w = hWant; hWant = null; hOpen(w.id); } return; }
  const id = decodeURIComponent(location.hash.slice(1)), st = history.state && history.state.sf;
  if (id && byId(id)) { if (!st) try { history.replaceState({ sf: 1 }, '', hUrl(id)); } catch (err) {} hOn = true; if (selected !== id) { if (!st) showDay(byId(id)); open(id); } return; }
  hOn = !!st; if (hOn) return;
  if ($('place').classList.contains('is-on')) placing(false); else if ($('sheetWrap').firstElementChild) close();
});
function sheet(html, same = false) {
  html ? hOpen(linkId()) : hClose();
  const keep = html && same && document.querySelector('.sf-sheet') ? document.querySelector('.sf-sheet').scrollTop : 0; if (!html) full = false;
  $('sheetWrap').innerHTML = html ? `<div class="sf-sheet ${full ? 'is-full' : ''}"><button class="sf-sheet__grip" id="grip" aria-label="Allarga o riduci la scheda"></button>${html}</div>` : ''; $('dock').hidden = !!html;
  { const forma = !!(html && ($('nt') || $('mt'))); $('app').classList.toggle('is-forming', forma); if (!forma) provVia(); }   /* v46.12: chiuso il modulo, il provvisorio se ne va */
  const el = document.querySelector('.sf-sheet'); if (!el) return;
  el.scrollTop = keep;
  const set = v => { full = v; el.classList.toggle('is-full', v); };
  let y0 = null;
  $('grip').onclick = () => set(!full);
  el.addEventListener('touchstart', ev => { y0 = el.scrollTop <= 0 || ev.target.id === 'grip' ? ev.touches[0].clientY : null; }, { passive: true });
  el.addEventListener('touchend', ev => { if (y0 === null) return; const dy = ev.changedTouches[0].clientY - y0; y0 = null;
    if (dy < -50 && !full) set(true); else if (dy > 70 && el.scrollTop <= 0) full ? set(false) : close(); }, { passive: true });
}
/* v44 · da dove viene: il sito e la pagina originale, in chiaro, in ogni scheda (Roberto, 28/12: «più chiaro il sito e la
   source da dove si arriva, così posso vedere effettivamente dal sito tutte le informazioni») */
const sitoDi = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (err) { return ''; } };
const fonteRiga = (x, dice) => `<a class="fonte__a" href="${esc(x.u)}" target="_blank" rel="noopener"><span class="fonte__n"><b>${esc(x.n)}</b>${sitoDi(x.u) ? `<em>${esc(sitoDi(x.u))}</em>` : ''}</span><span class="fonte__go">${dice}<i class="ti ti-external-link" aria-hidden="true"></i></span></a>`;
const fonteBox = e => { if (e.user) return '';
  if (e.c === 'poi') { const f = e.srcs || []; if (!f.length && !e.web) return '';
    return `<div class="fonte" id="fonte"><span class="fonte__k"><i class="ti ti-world" aria-hidden="true"></i>Da dove viene</span>${f.map(x => fonteRiga(x, 'Apri')).join('')}${e.web ? fonteRiga({ n: 'Sito ufficiale', u: e.web }, 'Apri') : ''}<em class="ver v${e.v}">${e.v === 2 ? 'confermato da più fonti' : e.v === 1 ? V1(e.srcs) : 'posizione verificata, storia da completare'}</em></div>`; }
  const a = e.src1 || (e.own ? null : SRC), b = e.src2, p = a || b; if (!p) return '';
  return `<div class="fonte" id="fonte"><span class="fonte__k"><i class="ti ti-world" aria-hidden="true"></i>Da dove viene</span>${fonteRiga(p, 'Apri la pagina originale')}${a && b ? fonteRiga(b, 'Confermato anche qui') : ''}</div>`; };
let tt; function toast(t, ms = 2800) { $('toast').textContent = t; $('toast').classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('is-on'), ms); }
function open(id, move = true) {
  const e = byId(id); if (!e) return;
  closeMark();
  if (!wide.matches && view !== 'map') { back = { v: view, y: $('panel').scrollTop }; setView('map', false); } else if (!selected) back = null;
  const same = selected === id; if (!same) full = false;
  selected = id;
  render();
  const live = isLive(e), on = going.includes(id), ok = still.includes(id), ns = notes(id), fv = isFav(id);
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <button class="sheet-fav ${fv ? 'is-on' : ''} ${fv && favNew === id ? 'is-new' : ''}" id="fav" aria-pressed="${fv}" aria-label="${fv ? 'Togli dai preferiti' : 'Metti nei preferiti'}">${heart(fv)}</button>
    <div class="sf-card__row"><span class="sf-cat c-${e.c}">${csym(e.c)}${CATS[e.c].n}</span>${hash(e) ? `<button class="genre hash" id="hb">${esc(hash(e))}</button>` : e.tag ? `<span class="genre">${esc(e.tag)}</span>` : ''}
    ${live ? (left(e) <= 30 ? `<span class="sf-tag">Finisce tra ${left(e)}'</span>` : `<span class="sf-tag"><span class="sf-dot" aria-hidden="true"></span>Live</span>`) : ''}</div>
    ${isPlace(e) ? stamp(e, 'in-sheet') : ''}<h2 class="sf-display-l" style="margin-top:12px">${esc(e.t)}</h2>${e.fur ? `<p class="fur">par furlan: ${esc(e.fur)}</p>` : ''}
    ${on && isFinite(e.e) ? `<span class="stamp-go ${fresh === id ? 'is-new' : ''}" aria-hidden="true">Ci vado!</span>` : ''}<div class="sf-label">${esc(isPlace(e) ? (e.wn || e.p) : span(e))}</div>
    ${e.mine && e.user ? `<div class="tuo" id="tuo"><span class="tuo__t"><b>L’hai attaccato tu</b>Si stacca da solo ${dayName(e.e).toLowerCase()} alle ${hm(e.e)}.<span class="tuo__piu"> Finito prima? Toglilo.</span></span><button type="button" class="sf-btn" id="del" aria-live="polite"><i class="ti ti-trash" aria-hidden="true"></i>Stacca</button></div>` : ''}
    ${isPlace(e) ? '' : `<div class="prices">${price(e, true)}${sagraTag(e)}${kid(e, true)}</div>`}
    ${e.pic?.f ? `<figure class="shot"><span class="sf-card__tape" aria-hidden="true"></span><img src="${esc(e.pic.f)}" alt="${esc(e.pic.cap || e.t)}" loading="lazy" onerror="this.parentNode.hidden=true"><figcaption>${e.pic.cap ? esc(e.pic.cap) + ' · ' : ''}Foto: <a href="${esc(e.pic.pg)}" target="_blank" rel="noopener">${esc(e.pic.c)}</a></figcaption></figure>` : ''}
    ${e.ph ? `<figure class="shot"><span class="sf-card__tape" aria-hidden="true"></span><img src="${esc(e.ph)}" alt="Foto di ${esc(e.t)}"><figcaption>Foto di @${esc(e.mine ? me() : e.user)}</figcaption></figure>` : ''}
    <p class="sf-body-l desc">${esc(e.d)}</p>
    ${isPlace(e) ? '' : fonteBox(e)}
    ${e.st ? `<div class="tale ${e.pk === 'memoria' ? 'is-sober' : ''}"><b>${e.pk === 'leggende' ? 'Si racconta che…' : e.pk === 'memoria' ? 'Cosa è successo qui' : 'La storia'}</b><p>${esc(e.st)}</p></div>` : ''}
    ${isPlace(e) && LORE.some(x => (x.pl || []).includes(id)) ? `<div class="rel"><b>Si racconta da queste parti</b>${LORE.filter(x => (x.pl || []).includes(id)).map(x => `<details class="lore"><summary><h3>${esc(x.t)}</h3>${x.w ? `<span class="lore-w"><i class="ti ti-map-pin" aria-hidden="true"></i>${esc(x.w)}</span>` : ''}</summary><p>${esc(x.x)}</p><small>Fonti: ${(x.src || []).map(f => `<a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.n)}</a>`).join(' · ')}${x.v === 1 ? ` · <em>${V1(x.src)}</em>` : ''}</small></details>`).join('')}</div>` : ''}
    ${isPlace(e) ? fonteBox(e) : ''}
    ${e.nt ? `<p class="sf-small pnote"><i class="ti ti-info-circle" aria-hidden="true"></i>${esc(e.nt)}</p>` : ''}
    ${e.pic && !e.pic.f ? `<p class="sf-small pnote"><i class="ti ti-photo" aria-hidden="true"></i><a href="${esc(e.pic.pg)}" target="_blank" rel="noopener">Guarda la foto su Wikimedia Commons</a> (${esc(e.pic.c)})</p>` : ''}
    ${e.img?.length ? `<div class="shots">${e.img.map(g => `<figure><img src="${esc(g.u)}" alt="${esc(e.t)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.hidden=true"><figcaption>${esc(g.c || '')}</figcaption></figure>`).join('')}</div>` : ''}
    <div class="where"><i class="ti ti-map-pin" aria-hidden="true"></i><div><b>${esc(e.p)}</b><span>${esc(e.a || 'Punto segnato sulla mappa')}</span><small>${origin() ? `${km(e.ll)} in linea d’aria da ${esc(homeName())} · ${trip(e)}` : `<button type="button" class="lnk" id="daDove"><i class="ti ti-current-location" aria-hidden="true"></i>Quanto dista? Dimmi da dove parti</button>`}</small></div></div>
    <div class="go">
      <button class="sf-btn" id="cpA"><i class="ti ti-copy" aria-hidden="true"></i>Copia indirizzo</button>
      <a class="sf-btn sf-btn--ghost" href="${osm(e)}" target="_blank" rel="noopener">Vedi su OpenStreetMap</a></div>
    ${nearBlock(e)}
    ${e.user ? `<div class="src sf-meta">${face(e.mine ? myFace || e.uf : e.uf) || '<i class="ti ti-user-circle" aria-hidden="true" style="font-size:18px"></i>'}@${esc(e.mine ? me() : e.user)}</div>` : e.c === 'poi' && !(e.srcs || []).length && !e.web ? '<div class="src sf-meta"><i class="ti ti-building" aria-hidden="true" style="font-size:18px"></i>Posto consigliato</div>' : ''}
    ${isPlace(e) ? `<div class="pvote" id="pv"><b>Ci sei stato? Dagli un voto</b><div><button data-v="1" class="${pvotes[id] > 0 ? 'is-on' : ''}" aria-pressed="${pvotes[id] > 0}">${ART.voto}Vale la visita</button><button data-v="-1" class="${pvotes[id] < 0 ? 'is-on' : ''}" aria-pressed="${pvotes[id] < 0}">Si può saltare</button></div>
      <small>${cloud && cloud.votePlace ? pvText(id) : pvotes[id] ? 'Voto salvato su questo dispositivo. Nella versione condivisa i voti di tutti si sommano.' : 'Nessuno ha ancora votato questo posto: il tuo sarebbe il primo voto.'}</small></div>` : ''}
    ${e.user && !e.mine ? `<div class="still"><p class="sf-small">È ancora così? ${cloud ? (R.still[id] || 0) : ok ? 1 : 0} ${(cloud ? (R.still[id] || 0) : ok ? 1 : 0) === 1 ? 'persona conferma' : 'persone confermano'}.</p><button class="sf-btn ${ok ? 'sf-btn--primary' : ''}" id="ok"><i class="ti ti-check" aria-hidden="true"></i>${ok ? 'Confermato' : 'C’è ancora'}</button><button class="sf-btn sf-btn--ghost" id="gone">Finito</button></div>` : ''}
    <div class="sf-sheet__actions">
      <button class="sf-btn" id="share"><i class="ti ti-share" aria-hidden="true"></i>Invita</button><span style="flex:1"></span>
      ${e.mine ? '' : `<button class="sf-btn sf-btn--ghost rep-b" id="rep" type="button"><i class="ti ti-flag" aria-hidden="true"></i>Segnala</button>`}</div>
    <div class="wall"><h3 class="sf-headline">Bacheca</h3>
      ${ns.length ? ns.map(n => `<div class="note"><b>${face(n.f)}@${esc(n.u)}</b><p>${esc(n.t)}</p></div>`).join('') : `<p class="sf-small" style="color:var(--text-secondary);margin:0">Ancora nessun messaggio. Scrivi il primo.</p>`}
      <form class="say" id="say"><input class="sf-input" id="sayT" maxlength="120" placeholder="Scrivi sulla bacheca" aria-label="Scrivi sulla bacheca"><button class="sf-btn sf-btn--primary" aria-label="Attacca il messaggio"><i class="ti ti-send" aria-hidden="true"></i></button></form>
    </div>
    <div class="actbar">${isFinite(e.e) ? `<button class="sf-going ${on ? 'is-on' : ''}" id="go"><i class="ti ti-walk" aria-hidden="true"></i>${on ? 'Ci vai' : 'Ci vado'}${count(e) ? ` <b>${count(e)}</b>` : ''}</button>` : isPlace(e) && e.pk !== 'memoria' ? `<button class="sf-going ${pvotes[id] > 0 ? 'is-on' : ''}" id="pvq" aria-pressed="${pvotes[id] > 0}">${ART.voto}Vale la visita</button>` : ''}<a class="sf-btn sf-btn--primary" href="${gmaps(e)}" target="_blank" rel="noopener"><i class="ti ti-route" aria-hidden="true"></i>Portami lì</a></div>`, same);
  $('x').onclick = close;
  $('fav').onclick = () => { const now = setFav(e); open(id, false); toast(now ? 'Nei preferiti. Li ritrovi tutti nel Profilo.' : 'Tolto dai preferiti.'); };
  document.querySelectorAll('.sf-sheet [data-near]').forEach(b => { b.onclick = () => { const t = byId(b.dataset.near); if (!t) return; showDay(t); open(t.id); }; });
  if ($('daDove')) $('daDove').onclick = () => openHome(id);
  const votePl = v => { const cur = pvotes[id] || 0, nv = cur === v ? 0 : v;
    if (cloud && cloud.votePlace) { const o = (R.pv[id] ||= { up: 0, dn: 0 }); if (cur > 0) o.up--; if (cur < 0) o.dn--; if (nv > 0) o.up++; if (nv < 0) o.dn++;
      /* se il voto non arriva, torna com'era */
      cloud.votePlace(id, nv).then(sync, err => { if (nv > 0) o.up--; if (nv < 0) o.dn--; if (cur > 0) o.up++; if (cur < 0) o.dn++; cur ? pvotes[id] = cur : delete pvotes[id]; store.set('pvotes', pvotes); if (selected === id && $('pv')) open(id, false); return fail(err); }); }
    nv ? pvotes[id] = nv : delete pvotes[id]; store.set('pvotes', pvotes); open(id, false); toast(nv > 0 ? 'Segnato: vale la visita.' : nv < 0 ? 'Segnato: si può saltare.' : 'Voto tolto.'); };
  if ($('pv')) $('pv').onclick = ev => { const b = ev.target.closest('button'); if (b) votePl(+b.dataset.v); };
  if ($('pvq')) $('pvq').onclick = () => votePl(1);
  if ($('hb')) $('hb').onclick = () => { byHash(hash(e)); close(true); if (!wide.matches) setView('list'); };
  $('cpA').onclick = () => { const t = e.a ? e.p + ', ' + e.a : e.ll[1] + ', ' + e.ll[0];
    (navigator.clipboard?.writeText(t) ?? Promise.reject()).then(() => toast('Indirizzo copiato.'), () => toast('Copia non riuscita: ' + t)); };
  if ($('go')) $('go').onclick = () => { if (needNick()) return; fresh = on ? null : id; setTimeout(() => { fresh = null; }, 600); going = on ? going.filter(x => x !== id) : going.concat(id); store.set('going', going);
    if (cloud) { R.go[id] = Math.max(0, (R.go[id] || 0) + (on ? -1 : 1)); cloud.go(id, !on).then(sync, fail); } open(id, false); };
  if ($('ok')) $('ok').onclick = () => { if (needNick()) return; still = ok ? still.filter(x => x !== id) : still.concat(id); store.set('still', still);
    if (cloud) { R.still[id] = Math.max(0, (R.still[id] || 0) + (ok ? -1 : 1)); cloud.still(id, !ok).then(sync, fail); } open(id, false); };
  if ($('gone')) $('gone').onclick = () => { if (needNick()) return; if (cloud) cloud.still(id, false).then(sync, fail); toast('Grazie della segnalazione!'); };
  if ($('rep')) $('rep').onclick = () => openReport(e);
  dueTocchi($('del'), e, '<i class="ti ti-trash" aria-hidden="true"></i>Sicuro? Stacca');
  $('share').onclick = () => passa(e);

  $('say').onsubmit = ev => { ev.preventDefault(); const t = $('sayT').value.trim(); if (!t) return;
    if (needNick()) return;
    if (cloud) { (R.notes[id] ||= []).push({ u: me(), t, f: myFace }); cloud.say(id, t).then(sync, fail); } else { (myNotes[id] ||= []).push({ u: me(), t }); store.set('notes', myNotes); }
    open(id, false); };
  line(e);
  if (move) focusOn(e);
}
/* l'invito a un evento o a un pin: il foglio di condivisione del telefono, altrimenti copia negli appunti */
/* v46.12 · staccare il proprio pin: un posto solo che lo fa, e due tocchi per farlo (il primo chiede conferma, dopo 4 secondi torna com'era) */
function stacca(e) { const id = e.id;
  if (cloud) { R.pins = R.pins.filter(x => x.id !== id); cloud.delPin(id, e.photo || null).then(sync, fail); } else { mine = mine.filter(x => x.id !== id); store.set('pins', mine); }
  close(); toast('Pin staccato.'); }
function dueTocchi(b, e, chiede) { if (!b) return; const prima = b.innerHTML; let t = 0;
  b.onclick = () => { if (b.classList.contains('is-sicuro')) { clearTimeout(t); return stacca(byId(e.id) || e); }
    b.classList.add('is-sicuro'); b.innerHTML = chiede; t = setTimeout(() => { if (!b.isConnected) return; b.classList.remove('is-sicuro'); b.innerHTML = prima; }, 4000); }; }
function passa(e) {
  const url = shareUrl(e), t = `${e.t}\n${isFinite(e.e) ? span(e) + ', ' : ''}${e.p}${e.a && e.a !== e.p ? ' (' + e.a + ')' : ''}\nCi vediamo lì?`;
  const copy = () => (navigator.clipboard?.writeText(t + '\n' + (url || gmaps(e))) ?? Promise.reject()).then(() => toast(url ? 'Invito copiato, con il link alla scheda: incollalo in chat.' : 'Invito copiato: incollalo in chat.'), () => toast('Copia non riuscita su questo dispositivo.'));
  if (url && navigator.share) navigator.share({ title: e.t, text: t, url }).catch(err => { if (err && err.name !== 'AbortError') copy(); }); else copy();
}
/* v48 · «attaccato!»: il foglio festeggia e spinge a farlo girare. Sta al posto dell'avviso e della scheda intera aperta di colpo:
   il foglietto resta scelto sulla mappa, la scheda intera si apre toccandolo o da «Guarda il foglietto» */
function fatto(e) {
  closeMark(); if (!wide.matches && view !== 'map') setView('map', false);
  back = null; full = false; selected = e.id; render();
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="fatto" id="fatto"><span class="fatto__m">${foglio('festa')}</span><div class="fatto__t"><h2 class="sf-title" id="fattoT">Attaccato!</h2>
    <p><b>${esc(e.t)}</b> è sulla mappa.${e.s > Date.now() + 5 * 60e3 ? ` Parte ${dayName(e.s).toLowerCase()} alle ${hm(e.s)}.` : ''} Si stacca ${dayName(e.e).toLowerCase()} alle ${hm(e.e)}.</p></div>
    <div class="fatto__b"><button class="sf-btn sf-btn--primary" id="fattoGira"><i class="ti ti-share" aria-hidden="true"></i>Fallo girare</button><button class="sf-btn" id="fattoOk">A posto così</button></div>
    <div class="fatto__r"><button type="button" class="fatto__v" id="fattoVedi">Guarda il foglietto</button><button type="button" class="fatto__s" id="fattoStacca" aria-live="polite"><i class="ti ti-trash" aria-hidden="true"></i>Hai sbagliato? Staccalo</button></div></div>`);
  $('x').onclick = $('fattoOk').onclick = close;
  $('fattoGira').onclick = () => passa(byId(selected) || e);
  $('fattoVedi').onclick = () => { const x = byId(selected) || e; open(x.id, false); };
  dueTocchi($('fattoStacca'), e, '<i class="ti ti-trash" aria-hidden="true"></i>Sicuro? Tocca ancora');
  focusOn(e);
}
function close(stay) { const b = back; back = null; selected = null; sheet(''); line(null);
  if (b && stay !== true && !wide.matches) { setView(b.v); $('panel').scrollTop = b.y; } else render(); }

/* ---------- segnala: un motivo, due parole se servono. Parte davvero solo nella versione condivisa ---------- */
function openReport(e) {
  const why = ['Non c’è più o è finito', 'Giorno, ora o posto sbagliati', 'Non è vero', 'Offensivo o fuori luogo']; let pick = -1;
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Torna alla scheda"><i class="ti ti-x" aria-hidden="true"></i></button>
  <form class="sf-form" id="rf" novalidate>
    <h2 class="sf-title">Segnala</h2>
    <p class="sf-small mf-lead">«${esc(e.t)}». Cosa non va?</p>
    <div class="durs" id="rw" role="group" aria-label="Motivo">${why.map((w, i) => `<button type="button" data-i="${i}">${w}</button>`).join('')}</div>
    <span class="sf-err" id="rErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scegli un motivo.</span>
    <label class="sf-field"><span>Due parole in più</span><textarea class="sf-input" id="rb" maxlength="300" placeholder="Facoltativo"></textarea></label>
    <button class="sf-btn sf-btn--primary sf-btn--block" type="submit"><i class="ti ti-flag" aria-hidden="true"></i>Manda la segnalazione</button>
    ${cloud && cloud.report ? '' : '<p class="sf-small">In questa anteprima la segnalazione non parte: funziona nella versione condivisa.</p>'}
  </form>`);
  const backTo = () => { if (byId(e.id)) open(e.id, false); else close(); };
  $('x').onclick = backTo;
  $('rw').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; pick = +b.dataset.i; [...$('rw').children].forEach(x => x.classList.toggle('is-on', x === b)); $('rErr').hidden = true; };
  $('rf').onsubmit = ev => { ev.preventDefault(); if (pick < 0) { $('rErr').hidden = false; return; }
    const body = (why[pick] + ($('rb').value.trim() ? ': ' + $('rb').value.trim() : '')).slice(0, 500);
    if (cloud && cloud.report) cloud.report(String(e.id).slice(0, 80), body).then(() => toast('Segnalazione inviata. Grazie!'), err => { console.warn(err); toast('Non riesco a mandarla adesso: riprova tra poco.'); });
    else toast('Anteprima: la segnalazione non è stata inviata.');
    backTo(); };
}

/* ---------- legenda: come si legge la mappa ---------- */
function openLegend() {
  closeMark(); addMenu(false); selected = null; line(null); if (!wide.matches && view !== 'map') setView('map', false); render();
  const cat = k => `<span class="lg-i"><span class="sq c-${k}">${csym(k)}</span><b>${CATS[k].n}</b></span>`;
  const FA = { storia: 'castello', natura: 'monte', tipico: 'tazzina', foto: 'panorama', folklore: 'maschera', memoria: 'lapide' };
  const fam = f => `<span class="lg-i"><span class="stamp sh-${FAM[f].sh}" style="--pc:${FAM[f].col};--s:28px">${ART[FA[f]]}</span><span><b>${FAM[f].n}</b><small>${FAM[f].x}</small></span></span>`;
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="legend"><h2 class="sf-title">Come si legge la mappa</h2>
    <p class="sf-body lg-lead">La forma dice che cos’è. Il disegno dice cosa trovi.</p>
    <h3>Succede in questi giorni</h3>
    <p class="sf-small">Un <b>foglietto colorato</b> è un evento vero, con giorno e ora. Il colore è la categoria, il disegno il tipo di serata. Più gente ci va, più il foglietto è grande.</p>
    <div class="lg-g">${['musica', 'cultura', 'feste', 'cibo', 'sport', 'incontri'].map(cat).join('')}</div>
    <div class="lg-g lg-col"><span class="lg-i"><span class="sq c-kids">${ART.palloncino}</span><span><b>Palloncino</b><small>adatto ai più piccoli, secondo la fonte dell’evento. Il cartellino «Per i più piccoli» in alto mostra solo quelli. Dove la fonte la scrive c’è anche l’età: «3-8 anni», «dai 6 anni»</small></span></span></div>
    <div class="lg-g lg-col"><span class="lg-i"><span class="sq c-sagre">${ART.spiedo}</span><span><b>Spiedo</b><small>una sagra. Quando ce n’è almeno una in programma, in alto compare il cartellino «Sagre»</small></span></span></div>
    <div class="lg-g lg-col"><span class="lg-i"><span class="sq c-utenti is-user">${ART.puntina}</span><span><b>Foglietto rosa</b><small>l’ha attaccato una persona, e si stacca da solo quando finisce</small></span></span>
      <span class="lg-i"><span class="dot l2" aria-hidden="true"></span><span><b>Puntino giallo</b><small>una nota lasciata da qualcuno: resta finché la gente la trova utile</small></span></span>
      <span class="lg-i"><span class="lg-heart">${heart(true)}</span><span><b>Cuore rosa</b><small>un tuo preferito: tocca il cuore in una scheda o su una nota. Li ritrovi nel Profilo</small></span></span></div>
    <h3>C’è sempre</h3>
    <p class="sf-small">I <b>timbri</b> sono i posti: non scadono. Dentro ogni scheda trovi la storia, le fonti e il voto.</p>
    <div class="lg-g lg-col">${Object.keys(FA).map(fam).join('')}
      <span class="lg-i"><span class="lg-dot" aria-hidden="true"></span><span><b>Puntino bianco</b><small>un posto visto da lontano: avvicinati e diventa un timbro</small></span></span></div>
    <h3>La cartina sotto</h3>
    <p class="sf-small">È disegnata a mano sopra i dati veri di OpenStreetMap: puntini verdi i boschi, filari le vigne, solchi i campi, sassi la roccia, casette i paesi. Il tratto trema un pelo, i posti sono al punto giusto.</p>
    <h3>Da dove arriva</h3>
    <p class="sf-small">Eventi e posti sono veri: le fonti sono in ogni scheda. I foglietti rosa li attaccano le persone.</p></div>`);
  $('x').onclick = close;
}
$('leg').onclick = ev => { ev.stopPropagation(); openLegend(); };
/* v39 · l'elenco degli eventi che stanno in un solo mucchio: prima quelli con un orario, poi quelli che durano più giorni */
function openGroup(items) {
  closeMark(); addMenu(false); selected = null; line(null); if (!wide.matches && view !== 'map') setView('map', false); render();
  const a = items.slice().sort((x, y) => (lungo(x) - lungo(y)) || (lungo(x) ? x.e - y.e : x.s - y.s)), dove = a.every(x => (x.a || x.p || '') === (a[0].a || a[0].p || '')) ? (a[0].a || a[0].p || '') : '';
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="mucchio"><h2 class="sf-title">${a.length} eventi qui</h2><p class="sf-small lead">${dove ? 'Stesso posto: ' + esc(dove) + '. ' : 'Stanno nello stesso punto della mappa. '}Tocca quello che ti interessa.</p>${a.map(row).join('')}</div>`);
  $('x').onclick = close;
  document.querySelector('.mucchio').onclick = ev => { const r = ev.target.closest('.row'); if (r) open(r.dataset.id); };
}

/* ---------- colonna / lista ---------- */
function row(e) {
  return `<button class="row c-${e.c} ${e.id === selected ? 'is-sel' : ''}" data-id="${esc(e.id)}">
    ${isPlace(e) ? stamp(e, 'in-row', isFav(e.id) ? heart(true, 'on-sq') : '') : `<span class="sq ${e.user ? 'is-user' : ''} ${e.ph ? 'has-ph' : ''}">${e.user && e.k ? `<span class="pin-k c-${e.k}"></span>` : ''}${e.ph ? `<img src="${esc(e.ph)}" alt="">` : sym(e)}${isFav(e.id) ? heart(true, 'on-sq') : ''}</span>`}
    <span><h3>${esc(e.t)}${isFav(e.id) ? '<span class="sf-sr"> (tra i tuoi preferiti)</span>' : ''}</h3><div class="sf-meta">${isPlace(e) ? (likeT(e) ? '<b class="liked-t">' + esc(likeT(e)) + '</b> · ' : '') + esc([e.wn || (e.st ? (e.pk === 'leggende' ? 'Con una leggenda' : 'Con una storia') : ''), e.tag].filter(Boolean).join(' · ')) : esc(isFinite(e.e) ? span(e) : 'Sempre') + (hash(e) ? ` · <b class="hash">${esc(hash(e))}</b>` : e.tag ? ' · ' + esc(e.tag) : '')}</div><div class="sf-meta addr"><i class="ti ti-map-pin" aria-hidden="true"></i><span>${esc(e.a || e.p)}${e.ll && origin() ? ` <em class="km">· ${kmShort(e.ll)}</em>` : ''}</span></div></span>
    <span class="r">${price(e)}${sagraTag(e)}${kid(e)}${isLive(e) ? `<span class="sf-tag"><span class="sf-dot" aria-hidden="true"></span>${left(e) <= 30 ? '-' + left(e) + "'" : 'Live'}</span>` : ''}${isFinite(e.e) && count(e) ? `<span class="n"><i class="ti ti-walk" aria-hidden="true"></i>${count(e)}</span>` : ''}</span></button>`;
}
/* ============ v45 · «sei qui»: il puntino con la posizione vera, e i dati in chiaro (Roberto, 28/12) ============
   «fai un bel puntino che si vede dove sono… premo quel punto e mi fa vedere le cose interessanti che ci sono vicino»
   «Vogliamo un'app trasparente sotto quel punto di vista, che non immagazzini dati, non venda, non faccia niente. Questo
   voglio che sia specificato.»
   La posizione si chiede solo dopo un tocco. La legge il browser e resta dentro questa pagina: non va nella memoria del
   telefono, non va al server, non va a Nominatim. Nella memoria resta solo «il puntino lo voglio acceso» (sì o no).
   Senza permesso non c'è nessun punto: il «tu · Udine» fisso di prima diceva una cosa non vera. */
function geoPerm() { try { return navigator.permissions.query({ name: 'geolocation' }).then(p => p.state, () => 'prompt'); } catch (err) { return Promise.resolve('prompt'); } }
function quiBtn() {
  quiB.dataset.s = quiStato; quiB.classList.toggle('is-on', quiStato === 'acceso'); quiB.classList.toggle('is-busy', quiStato === 'cerca');
  const t = quiStato === 'acceso' ? 'qui vicino' : quiStato === 'cerca' ? 'ti cerco…' : 'dove sono?';
  quiB.querySelector('span').textContent = t;
  quiB.setAttribute('aria-label', quiStato === 'acceso' ? 'Sei qui: guarda cosa c’è vicino' : quiStato === 'cerca' ? 'Ti sto cercando' : 'Dove sono? Mostra la mia posizione sulla mappa'); quiB.title = quiB.getAttribute('aria-label'); }
/* su telefono il pulsante sta subito sopra la «i» dei crediti della mappa, che cambia altezza con la striscia in fondo */
function quiPos() { if (wide.matches) { quiB.style.top = ''; return; }
  const a = document.querySelector('.maplibregl-ctrl-bottom-left .maplibregl-ctrl'), m = quiB.offsetParent; if (!a || !m) return;
  const r = a.getBoundingClientRect(), M = m.getBoundingClientRect(); if (r.height < 4) return;
  quiB.style.top = Math.round(r.top - M.top - quiB.offsetHeight - 10) + 'px'; }
function quiFerma() { if (quiW != null) { try { navigator.geolocation.clearWatch(quiW); } catch (err) {} quiW = null; } }
function quiSpegni(zitto) { quiFerma(); const era = !!qui; qui = null; quiStato = 'spento'; quiVuole = false; store.set('gps', false); meDraw(); quiBtn();
  if (zitto) return; close(); if (era) toast('Puntino spento.' + (home ? ' I chilometri partono da ' + home.n + '.' : '')); }
function quiRidisegna() { const a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && $('panel').contains(a)) return void setTimeout(quiRidisegna, 1500); render(); }
/* come: 'mano' = lo ha chiesto la persona adesso · 'zitto' = il permesso c'era già, si riaccende senza dire niente
   giro 1: lettura precisa, 10 secondi · giro 2, se la prima non arriva: lettura larga (quella che un computer sa dare con
   le reti Wi-Fi), 15 secondi · giro 3: arrivata la lettura larga, in silenzio si riprova quella precisa.
   (Roberto, 29/12: «il gps non mi trova sul mac», «non mi mostra avviso»: prima si diceva solo «non riesco a trovarti») */
function quiVia(come, giro = 1) {
  if (!('geolocation' in navigator)) { if (come === 'mano') openQuiNo('assente'); return; }
  quiFerma(); if (!qui) quiStato = 'cerca'; quiBtn();
  const mio = quiVia.n = (quiVia.n || 0) + 1; if (giro === 1) quiVia.da = Date.now();
  let primo = true;
  quiW = navigator.geolocation.watchPosition(p => { const c = primo ? come : 'zitto', uno = primo; primo = false; quiPreso(p, c);
      if (uno && giro === 2) setTimeout(() => { if (mio === quiVia.n && qui && quiStato === 'acceso' && !document.hidden) quiVia('zitto', 3); }, 1200); },
    e => { if (e.code === 1) { const era = !!qui; quiFerma(); qui = null; quiStato = 'spento'; meDraw(); quiBtn(); if (era) quiRidisegna();
        if (come === 'mano' && primo) geoPerm().then(s => openQuiNo(s === 'denied' ? 'negato' : 'sistema', { stato: s, cod: 1, msg: e.message })); return; }
      if (qui || !primo) return;   /* una lettura c'è già: si tiene l'ultima */
      if (giro === 1) return quiVia(come, 2);
      quiFerma(); quiStato = 'spento'; quiBtn(); if (come === 'mano') geoPerm().then(s => openQuiNo('introvabile', { stato: s, cod: e.code, msg: e.message })); },
    giro === 2 ? { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 } : { enableHighAccuracy: true, timeout: giro === 1 ? 10000 : 20000, maximumAge: 30000 });
  /* la domanda del browser a volte non si vede (su Chrome può restare in piccolo nella barra dell'indirizzo): prima un avviso, poi la scheda che spiega */
  if (come !== 'mano' || giro !== 1) return;
  const attesa = () => mio === quiVia.n && quiStato === 'cerca' && !qui;
  setTimeout(() => { if (attesa() && wide.matches) geoPerm().then(s => { if (s === 'prompt' && attesa()) toast('Se il browser ti ha chiesto il permesso, la domanda è in alto, vicino all’indirizzo.', 6000); }); }, 9000);
  setTimeout(() => { if (attesa()) geoPerm().then(s => { if (s === 'prompt' && attesa() && !document.querySelector('.sf-sheet')) openQuiNo('muto', { stato: s }); }); }, 30000);
}
function quiPreso(p, come) {
  const ll = [p.coords.longitude, p.coords.latitude], acc = Math.round(p.coords.accuracy || 0), prima = qui;
  if (!isFinite(ll[0]) || !isFinite(ll[1])) return;
  if (prima && dist(ll, prima.ll) < 0.012 && Math.abs(acc - prima.acc) < 25) return;   /* ferma: niente da ridisegnare */
  qui = { ll, acc }; quiStato = 'acceso'; if (!quiVuole) { quiVuole = true; store.set('gps', true); }
  if (vuoleVicini) { vuoleVicini = false; near = true; store.set('near', true); }
  meDraw(); quiBtn();
  if (!prima && document.querySelector('.sf-sheet .quis.is-no')) close();
  if (prima) return riordina();   /* ci si sposta: si muove il puntino, l'elenco si aggiorna al prossimo ridisegno */
  if (come !== 'mano') return quiRidisegna();
  const dopo = quiDopo; quiDopo = 'mappa';
  if (typeof dopo === 'string' && dopo !== 'mappa' && dopo !== 'resta' && byId(dopo)) return open(dopo);   /* si torna alla scheda da cui si era partiti */
  quiRidisegna();
  if (!inFvg(ll)) return toast('Sei fuori dal Friuli Venezia Giulia: sulla mappa non ti vedo, ma i chilometri partono da dove sei.', 5600);
  if (dopo === 'resta' || selected || document.querySelector('.sf-sheet') || sceglie()) return toast('Eccoti: il puntino è sulla mappa e i chilometri partono da lì.', 4200);
  if (!wide.matches && view !== 'map') setView('map');
  volo(ll, Math.max(map.getZoom(), 11)); toast('Eccoti. Tocca il puntino per vedere cosa c’è vicino.', 4600);
}
function quiTocca(dopo = 'mappa') {
  if (qui) return openQui();
  if (quiStato === 'cerca') { if (Date.now() - (quiVia.da || 0) < 8000) return toast('Ti sto cercando…');
    return void geoPerm().then(s => s === 'prompt' ? openQuiNo('muto', { stato: s }) : toast('Ti sto ancora cercando…')); }
  quiDopo = dopo;
  if (!('geolocation' in navigator)) return openQuiNo('assente');
  /* chi il puntino lo aveva già acceso la spiegazione l'ha letta: un tocco e chiede il browser (su iPhone il permesso vale spesso una visita sola) */
  geoPerm().then(s => s === 'granted' || (s !== 'denied' && quiVuole) ? quiVia('mano') : s === 'denied' ? openQuiNo('negato', { stato: s }) : openQuiChiedi());
}
const quiLucchetto = () => `<p class="quis__p"><i class="ti ti-lock" aria-hidden="true"></i><span><b>Resta sul tuo ${wide.matches ? 'dispositivo' : 'telefono'}.</b> sfuei non salva la tua posizione e non la manda a nessuno.</span></p>`;
/* prima di far comparire la domanda del browser si dice a cosa serve e che fine fa la posizione */
function openQuiChiedi() {
  closeMark(); selected = null; line(null);
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="quis"><span class="quis__ic" aria-hidden="true"><i class="ti ti-current-location"></i></span><h2 class="sf-title">Dove sei?</h2>
    <p class="sf-body">Ti metto un puntino sulla mappa e ti faccio vedere cosa c’è lì vicino. ${wide.matches ? 'Il browser' : 'Il telefono'} ti chiede il permesso: decidi tu.</p>
    ${quiLucchetto()}
    <button class="sf-btn sf-btn--primary" id="quiSi"><i class="ti ti-current-location" aria-hidden="true"></i>Mostra dove sono</button>
    <button class="sf-btn" id="quiCom">Scelgo io un comune</button>
    <button type="button" class="lnk" id="quiPriv">Come trattiamo i tuoi dati</button></div>`);
  $('x').onclick = close; $('quiSi').onclick = () => { close(); quiVia('mano'); }; $('quiCom').onclick = () => openHome(quiDopo); $('quiPriv').onclick = openPrivacy;
}
/* che dispositivo e che browser: serve solo a usare le parole giuste (dove si riaccende la posizione), non esce da qui */
function quiDisp() {
  const u = navigator.userAgent || '', tocco = (navigator.maxTouchPoints || 0) > 1;
  const os = /Android/.test(u) ? 'android' : /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && tocco) ? 'ios' : /Macintosh|Mac OS X/.test(u) ? 'mac' : /Windows/.test(u) ? 'win' : 'altro';
  const br = /Edg(e|A|iOS)?\//.test(u) ? 'Edge' : /Firefox\/|FxiOS/.test(u) ? 'Firefox' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /OPR\//.test(u) ? 'Opera' : /Chrome\/|CriOS/.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : '';
  return { os, br, nome: { android: 'Android', ios: 'iPhone', mac: 'Mac', win: 'Windows', altro: '' }[os] };
}
/* perche: 'assente' il browser non ha la posizione · 'negato' il sito ha un no salvato nel browser · 'sistema' il browser dice no senza
   un no salvato (la tiene spenta il dispositivo, oppure la domanda è stata rifiutata o chiusa) · 'introvabile' il permesso c'è ma la
   posizione non arriva · 'muto' la domanda del browser è rimasta senza risposta. d: stato del permesso, codice e parole dell'errore */
function openQuiNo(perche, d = {}) {
  let top = false; try { top = window.top === window.self; } catch (err) {}
  closeMark(); selected = null; line(null);
  const { os, br, nome } = quiDisp(), pc = os === 'mac' || os === 'win' || (os === 'altro' && wide.matches);
  const cosa = os === 'mac' ? 'il Mac' : os === 'ios' ? 'l’iPhone' : pc ? 'il computer' : 'il telefono', Cosa = cosa[0].toUpperCase() + cosa.slice(1);
  const delBr = br && br !== 'Chrome' ? 'di ' + br : br ? 'di Chrome (o del browser che stai usando)' : 'del browser che stai usando';
  /* dove si riaccende la posizione del dispositivo, con le parole che si leggono a schermo: in una frase (dove) e a passi (passi) */
  const dove = os === 'mac' ? `apri Impostazioni di Sistema, «Privacy e sicurezza», «Servizi di localizzazione»: accendili, con la spunta ${delBr}, poi chiudi e riapri il browser`
    : os === 'win' ? 'apri Impostazioni, «Privacy e sicurezza», «Posizione»: accendi i servizi di posizione e il permesso per le app desktop'
    : os === 'ios' ? 'apri Impostazioni, «Privacy e sicurezza», «Localizzazione»: accendila, e alla voce «Siti web di Safari» scegli «Mentre usi l’app»'
    : os === 'android' ? `accendi «Posizione» dalla tendina in alto e controlla che il browser abbia il permesso (Impostazioni, App, ${br || 'il tuo browser'}, Autorizzazioni)`
    : 'controlla nelle impostazioni del dispositivo che la posizione sia accesa e permessa al browser';
  const passi = os === 'mac' ? ['<b>Apri Impostazioni di Sistema</b>, «Privacy e sicurezza», «Servizi di localizzazione».', `<b>Accendili</b>, e accendi anche la spunta ${delBr}.`, '<b>Chiudi e riapri il browser</b>, poi riprova.']
    : os === 'win' ? ['<b>Apri Impostazioni</b>, «Privacy e sicurezza», «Posizione».', '<b>Accendi</b> i servizi di posizione e il permesso per le app desktop.', '<b>Riprova.</b>']
    : os === 'ios' ? ['<b>Apri Impostazioni</b>, «Privacy e sicurezza», «Localizzazione», e accendila.', '<b>Alla voce «Siti web di Safari»</b> scegli «Mentre usi l’app».', '<b>Torna qui e riprova.</b>']
    : os === 'android' ? ['<b>Accendi «Posizione»</b> dalla tendina in alto.', `<b>Controlla il permesso del browser</b>: Impostazioni, App, ${br || 'il tuo browser'}, Autorizzazioni.`, '<b>Torna qui e riprova.</b>']
    : ['Controlla nelle impostazioni del dispositivo che la posizione sia accesa e permessa al browser.'];
  const wifi = `<b>Wi-Fi spento.</b> ${os === 'mac' ? 'Il Mac si orienta' : 'I computer si orientano'} con le reti Wi-Fi attorno: tienilo acceso anche se navighi col cavo.`;
  const sicuro = d.stato === 'granted' || /system/i.test(d.msg || ''), chiuso = !top && perche !== 'assente' && perche !== 'introvabile';
  /* titolo, due righe che dicono cosa succede, i passi da fare, il simbolo */
  const [t, x, l, ic] = perche === 'assente' ? ['Qui la posizione non si legge', 'Questo browser non la mette a disposizione. Puoi scegliere tu un comune: i chilometri partono da lì.', [], 'lock']
    : chiuso ? ['Qui la posizione è spenta', 'Stai guardando sfuei dentro un’anteprima, e lì il browser non dà la posizione. Sul sito vero funziona. Intanto puoi scegliere tu un comune.', [], 'lock']
    : perche === 'negato' ? ['La posizione è bloccata', 'Per questo sito il browser ha un no salvato, quindi non te lo chiede più.',
        os === 'ios' ? ['<b>Apri Impostazioni</b>, «Privacy e sicurezza», «Localizzazione», «Siti web di Safari», e scegli «Mentre usi l’app».', '<b>Se è già così</b>, guarda in Impostazioni, Safari, «Posizione»: mettila su «Chiedi».', '<b>Torna qui e riprova.</b>']
          : pc ? ['<b>Clicca il simbolo a sinistra dell’indirizzo</b>, in alto.', '<b>Cerca «Posizione»</b> e rimettila su «Consenti».', '<b>Riprova.</b>']
          : ['<b>Tocca il simbolo a sinistra dell’indirizzo</b>, poi «Autorizzazioni».', '<b>Riaccendi «Posizione».</b>', '<b>Riprova.</b>'], 'lock']
    : perche === 'sistema' ? (sicuro ? [`${Cosa} tiene spenta la posizione`, `Il permesso per sfuei c’è, ma ${cosa} non passa la posizione al browser. Si riaccende così:`, passi, 'lock']
        : ['Il browser non mi dà la posizione', `Se alla domanda del browser hai detto di no, o l’hai chiusa, basta riprovare e dire di sì. Se invece non ti ha chiesto niente, è ${cosa} che la tiene spenta:`, passi, 'lock'])
    : perche === 'muto' ? ['Aspetto il tuo permesso', `${pc ? 'Il browser' : Cosa} dovrebbe averti chiesto se può dirmi dove sei.`,
        pc ? ['<b>Guarda in alto</b>, sotto l’indirizzo: la domanda di solito compare lì.', '<b>Guarda dentro la barra dell’indirizzo</b>: a volte resta lì in piccolo, come un’iconcina della posizione da cliccare.']
            .concat(os === 'altro' ? [] : [`<b>Se non c’è proprio niente</b>, è ${cosa} che la tiene spenta: ${dove}.`])
          : ['<b>Se la domanda non si vede</b>, riprova.', `<b>Se non compare mai</b>, ${dove}.`], 'current-location']
    : ['Non riesco a trovarti', pc ? `Il permesso c’è, ma ${cosa} non riesce a capire dov’è. Di solito è una di queste due cose:` : `Il permesso c’è, ma ${cosa} adesso non trova la posizione.`,
        pc ? [`<b>Posizione ${os === 'mac' ? 'del Mac' : 'del computer'} spenta</b>, del tutto o solo per il browser. Per riaccenderla ${dove}.`, wifi]
          : [`<b>Controlla che la posizione sia accesa</b>: ${os === 'ios' ? 'Impostazioni, «Privacy e sicurezza», «Localizzazione»' : 'tendina in alto, «Posizione»'}.`, '<b>Al chiuso può volerci un po’</b>: riprova vicino a una finestra o all’aperto.'], 'current-location'];
  const riga = perche === 'assente' || chiuso ? '' : `<p class="quis__t">Se chiedi aiuto, riporta questa riga: ${nome || 'dispositivo'} · ${br || 'browser'} · permesso «${esc(d.stato || (perche === 'negato' ? 'denied' : '?'))}» · ${d.cod ? 'risposta ' + (+d.cod || 0) : 'nessuna risposta'}${d.msg ? ' · ' + esc(String(d.msg).slice(0, 90)) : ''}</p>`;
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="quis is-no" data-perche="${chiuso ? 'chiuso' : perche}"><span class="quis__ic" aria-hidden="true"><i class="ti ti-${ic}"></i></span><h2 class="sf-title">${t}</h2>
    <p class="sf-body">${x}</p>
    ${l.length ? `<ol class="quis__l${l.length < 2 ? ' is-1' : ''}">${l.map(p => `<li>${p}</li>`).join('')}</ol>` : ''}
    ${perche !== 'assente' && !chiuso ? '<button class="sf-btn sf-btn--primary" id="quiSi"><i class="ti ti-current-location" aria-hidden="true"></i>Riprova</button>' : ''}
    <button class="sf-btn" id="quiCom">Scelgo io un comune</button>${riga}</div>`);
  $('x').onclick = close; if ($('quiSi')) $('quiSi').onclick = () => { close(); quiVia('mano'); }; $('quiCom').onclick = () => openHome(quiDopo);
}
/* toccato il puntino: le cose interessanti lì attorno, dal più vicino. Eventi del giorno scelto, posti da vedere, note */
function openQui(move = true) {
  if (!qui) return quiTocca();
  closeMark(); selected = null; line(null);
  const o = qui.ll, d = x => dist(x.ll, o), byD = (x, y) => d(x) - d(y), [a, b] = range(), G = new Date(); if (typeof when === 'number') G.setDate(G.getDate() + when);
  const g = when === 'now' ? 'adesso' : when === 0 ? 'oggi' : when === 1 ? 'domani' : when === 'later' ? 'più avanti' : GGL[G.getDay()] + ' ' + G.getDate();
  const evT = all().filter(x => isFinite(x.e) && x.ll && x.s < b && x.e > a && (when !== 'later' || x.s >= a)).sort(byD);
  let ev = evT.filter(x => d(x) <= 20).slice(0, 6); const evL = ev.length < 2 && evT.length > ev.length; if (evL) ev = evT.slice(0, 3);
  const plT = PLACES.filter(x => x.ll).sort(byD); let pl = plT.filter(x => d(x) <= 10).slice(0, 6); const plL = pl.length < 2 && plT.length > pl.length; if (plL) pl = plT.slice(0, 3);
  const nt = allMarks().filter(m => m.ll && mscore(m) > GONE && d(m) <= 5).sort(byD).slice(0, 3);
  const tw = TW.slice().sort((x, y) => dist([x[2], x[3]], o) - dist([y[2], y[3]], o))[0], dove = tw && dist([tw[2], tw[3]], o) < 12 ? tw[0] : '';
  /* v46.15 · la strada da qui: tutto in fila dal più vicino, con i cartelli delle distanze */
  const FASCE = [['a due passi', 'passi', 'entro 1 km'], ['in bici', 'bici', 'entro 5 km'], ['più in là', 'segnavia', 'entro 20 km'], ['fuori mano', 'treno', 'i più vicini che ci sono']];
  const ORD = { ev: 0, nt: 1, pl: 2 }, metriN = k => k < 0.95 ? Math.max(1, Math.round(k * 10)) / 10 : k < 9.5 ? +k.toFixed(1) : Math.round(k);
  const fascia = k => k <= 1 ? 0 : k <= 5 ? 1 : k <= 20 ? 2 : 3, metri = k => fmtNear(k).replace(/^a /, '');
  /* un po' per cartello, così la strada arriva lontano anche in città: fino a 5 eventi e 3 posti a due passi, altrettanti in bici e più in là */
  const perFascia = (L, n) => [0, 1, 2].flatMap(f => L.filter(x => fascia(d(x)) === f).slice(0, n));
  if (!evL) ev = perFascia(evT.filter(x => d(x) <= 20), 5); if (!plL) pl = perFascia(plT.filter(x => d(x) <= 10), 3);
  const tappe = [...ev.map(x => ['ev', x]), ...pl.map(x => ['pl', x]), ...nt.map(x => ['nt', x])].map(([q, x]) => [q, x, d(x)]).sort((x, y) => (metriN(x[2]) - metriN(y[2])) || (ORD[x[0]] - ORD[y[0]]) || (x[2] - y[2]));   /* a pari distanza scritta, prima gli eventi */
  let fa = -1; const strada = tappe.map(([q, x, k], i) => { const f = fascia(k), cart = f !== fa ? `<li class="qv-f" data-f="${f}"><span class="qv-fl">${ART[FASCE[f][1]] || ''}${FASCE[f][0]}</span><small>${FASCE[f][2]}</small></li>` : ''; fa = f;
    const corpo = q === 'nt' ? `<button type="button" class="qv-c is-nt" data-mark="${esc(x.id)}"><span class="dot l${mlevel(x)}" aria-hidden="true"></span><span><b>${esc(x.t)}</b><small>nota lasciata qui · ${ups(x)} utile</small></span></button>`
      : `<button type="button" class="qv-c" data-near="${esc(x.id)}">${isPlace(x) ? stamp(x, 'in-row') : `<span class="sq c-${x.c}">${sym(x)}</span>`}<span><b>${esc(x.t)}</b><small>${esc(q === 'pl' ? (x.tag || 'Posto') : span(x))}</small></span></button>`;
    return cart + `<li class="qv-s is-${q} r${i % 3}" data-f="${f}"><span class="qv-m">${metri(k)}</span><span class="qv-n" aria-hidden="true"></span>${corpo}</li>`; }).join('');
  const quanti = [['tutto', 'tutto', tappe.length], ['ev', 'eventi', ev.length], ['pl', 'posti', pl.length], ['nt', 'note', nt.length]].filter(x => x[0] === 'tutto' || x[2]);
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="quiv qv">
    <div class="qv-top"><span class="qv-k">sei qui${dove ? ' · ' + esc(dove) : ''}</span><h2 class="sf-title">Qui vicino</h2><p class="qv-sub">${g}, dal più vicino al più lontano</p></div>
    ${qui.acc > 400 ? `<p class="sf-small quiv__a"><i class="ti ti-info-circle" aria-hidden="true"></i>Il tuo dispositivo dà una posizione approssimativa: può sbagliare di ${qui.acc < 950 ? Math.round(qui.acc / 100) * 100 + ' m' : 'circa ' + Math.round(qui.acc / 1000) + ' km'}.</p>` : ''}
    ${quanti.length > 2 ? `<div class="qv-fi" id="qvFi" role="group" aria-label="Cosa vuoi vedere">${quanti.map(([q, n, c], i) => `<button type="button" data-q="${q}" class="${i ? '' : 'is-on'}" aria-pressed="${!i}">${n}<small>${c}</small></button>`).join('')}</div>` : ''}
    <ol class="qv-strada" id="qvStrada"><li class="qv-qui"><span class="qv-m"></span><span class="quiv__d" aria-hidden="true"></span><span class="qv-tu">tu sei qui</span></li>
      ${!ev.length ? `<li class="qv-0"><span class="qv-m"></span><span class="qv-n" aria-hidden="true"></span><p class="sf-small">Nessun evento ${g}. Prova un altro giorno, in alto.</p></li>` : ''}
      ${strada}
      <li class="qv-fine"><span class="qv-m"></span><span class="qv-n" aria-hidden="true"></span><span class="qv-tu">più in là c’è tutta la mappa</span></li></ol>
    ${quiLucchetto()}
    <div class="quiv__b"><button class="sf-btn" id="quiOff">Spegni il puntino</button><button type="button" class="lnk" id="quiPriv">Come trattiamo i tuoi dati</button></div></div>`);
  document.querySelector('.sf-sheet')?.classList.add('is-qui');
  if ($('qvFi')) $('qvFi').onclick = ev2 => { const b2 = ev2.target.closest('button'); if (!b2) return; const q = b2.dataset.q, st = $('qvStrada');
    [...$('qvFi').children].forEach(x => { x.classList.toggle('is-on', x === b2); x.setAttribute('aria-pressed', x === b2); });
    st.querySelectorAll('.qv-s').forEach(li => { li.hidden = q !== 'tutto' && !li.classList.contains('is-' + q); });
    st.querySelectorAll('.qv-f').forEach(li => { li.hidden = ![...st.querySelectorAll(`.qv-s[data-f="${li.dataset.f}"]`)].some(x => !x.hidden); }); };
  $('x').onclick = close; $('quiOff').onclick = () => quiSpegni(); $('quiPriv').onclick = openPrivacy;
  document.querySelectorAll('.sf-sheet [data-near]').forEach(k => { k.onclick = () => { const t = byId(k.dataset.near); if (!t) return; showDay(t); open(t.id); }; });
  document.querySelectorAll('.sf-sheet [data-mark]').forEach(k => { k.onclick = () => { const id = k.dataset.mark; close(); if (!wide.matches) setView('map'); openMark(id); }; });
  if (!move || !inFvg(o)) return;
  /* la mappa inquadra il puntino e le prime cose dell'elenco, lasciando libera la parte coperta dalla scheda */
  if (!wide.matches && view !== 'map') setView('map', false);
  const R = map.getContainer().getBoundingClientRect(), S = document.querySelector('.sf-sheet')?.getBoundingClientRect(), bb = new maplibregl.LngLatBounds(o, o);
  [...(evL ? [] : ev.slice(0, 4)), ...(plL ? [] : pl.slice(0, 3))].filter(x => d(x) <= 14).forEach(x => bb.extend(x.ll));
  const pad = wide.matches ? { top: 90, bottom: 110, right: 90, left: Math.round(Math.max(60, (S ? S.right - R.left : 0) + 50)) }
    : { top: Math.round(($('count')?.getBoundingClientRect().bottom || 196) - R.top + 56), bottom: Math.round(Math.max(40, S ? R.bottom - S.top + 36 : 40)), left: 48, right: 48 };
  if (pad.top + pad.bottom > R.height - 60) pad.bottom = Math.max(20, R.height - 60 - pad.top);
  mossa = true; inVolo = Date.now();
  map.fitBounds(bb, { padding: pad, maxZoom: 12.4, duration: calm.matches ? 0 : 650 });
}
/* i dati, in chiaro: cosa non si fa, che fine fa la posizione, cosa resta e dove. Dice solo cose vere:
   la bacheca condivisa tiene quello che le persone attaccano, e si dice */
const privPunti = () => `<li><i class="ti ti-check" aria-hidden="true"></i><span><b>Niente pubblicità, niente tracciamento.</b></span></li>
  <li><i class="ti ti-check" aria-hidden="true"></i><span><b>Niente dati venduti.</b> A nessuno.</span></li>
  <li><i class="ti ti-check" aria-hidden="true"></i><span><b>La tua posizione resta sul tuo ${wide.matches ? 'dispositivo' : 'telefono'}.</b> Non la salviamo e non la mandiamo a nessuno.</span></li>
  <li><i class="ti ti-check" aria-hidden="true"></i><span><b>Teniamo solo quello che attacchi tu</b>${cloud ? ', perché lo vedano gli altri.' : '.'}</span></li>`;
const privBlock = () => `<div class="priv" id="priv"><b class="priv__t"><i class="ti ti-lock" aria-hidden="true"></i>I tuoi dati, in chiaro</b><ul>${privPunti()}</ul><button type="button" class="sf-btn" id="privB">Leggi tutto: sono poche righe</button></div>`;
const posBlock = () => `<div class="pos${qui ? ' is-on' : ''}" id="pos"><span class="pos__ic" aria-hidden="true"><i class="ti ti-current-location"></i></span><p><b>${qui ? 'Il puntino «sei qui» è acceso' : home ? 'Parti da ' + esc(home.n) : 'Dove sei?'}</b><span>${qui ? 'Lo vedi solo tu, e resta su questo ' + (wide.matches ? 'dispositivo' : 'telefono') + '.' : home ? 'I chilometri partono da lì. Puoi anche accendere il puntino con la tua posizione.' : 'Accendi il puntino sulla mappa: vedi cosa c’è vicino e quanto dista.'}</span></p><div class="pos__b"><button type="button" class="sf-btn${qui ? '' : ' sf-btn--primary'}" id="posB">${qui ? 'Spegni' : 'Accendi'}</button>${qui ? '' : `<button type="button" class="lnk" id="posC">${home ? 'cambia comune' : 'scelgo un comune'}</button>`}</div></div>`;
function privWire() { if ($('privB')) $('privB').onclick = openPrivacy; if ($('posB')) $('posB').onclick = () => { if (qui) { quiSpegni(true); render(); toast('Puntino spento.'); } else quiTocca('mappa'); }; if ($('posC')) $('posC').onclick = () => openHome('resta'); }
function openPrivacy() {
  closeMark(); selected = null; line(null);
  const P = (t, x) => `<div class="privs__p"><b>${t}</b><p>${x}</p></div>`;
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="privs"><span class="quis__ic" aria-hidden="true"><i class="ti ti-lock"></i></span><h2 class="sf-title">I tuoi dati, in chiaro</h2>
    <p class="sf-body privs__l">sfuei serve a guardare cosa succede in Friuli, non a guardare te.</p>
    ${P('Cosa non facciamo', 'Niente pubblicità. Niente tracciamento e niente statistiche su di te. Niente dati venduti o regalati a qualcuno.')}
    ${P('La tua posizione', 'Serve solo a disegnare il puntino «sei qui» e a contare i chilometri. Il conto lo fa il tuo dispositivo: la posizione non viene salvata e non viene mandata a nessuno, nemmeno a noi. La spegni quando vuoi.')}
    ${cloud ? P('Cosa teniamo', 'Solo quello che metti tu sulla mappa, perché lo vedano gli altri: pin, note, messaggi, foto, voti, i «ci vado», le segnalazioni che mandi e il soprannome. Il punto dove attacchi un pin è pubblico: è il pin. I pin escono dalla mappa da soli quando finiscono; pin e note li stacchi quando vuoi.')
      + P('Se entri con Google', 'Google ci dice nome, email e immagine del profilo: servono solo a riconoscerti quando torni. Gli altri vedono soltanto il soprannome e la foto che scegli tu. Finché non premi «Continua con Google», Google non sa chi sei: gli arriva solo la richiesta dei caratteri, come da ogni sito che usa Google Fonts. Quando lo premi ti porto sulla sua pagina, passando da Supabase, e poi torni qui.')
      : P('Cosa teniamo', 'In questa versione di prova pin, note e profilo restano solo su questo dispositivo. Nella versione online quello che attacchi sta su una bacheca condivisa, perché lo vedano gli altri.')}
    ${DONA[0] ? P('Se offri un caffè', 'Il pulsante «offri un caffè» è un collegamento: apre ' + esc(DONA[1]) + ', un sito a parte con le sue regole. Si paga lì, da qui non passa niente e finché non lo tocchi a quel sito non arriva niente.') : ''}
    ${P('Sul tuo dispositivo', 'Preferiti, soprannome e il comune da cui parti stanno nella memoria del browser. Li cancelli svuotando i dati del sito.')}
    ${cloud ? P('Chi fa funzionare l’app', 'Le pagine e la cartina arrivano da GitHub, i caratteri da Google Fonts, le icone da jsDelivr; pin, foto e accesso stanno su Supabase. Quando attacchi un pin, il punto che hai scelto va a OpenStreetMap per trovare il nome della via. Come per ogni sito, questi servizi vedono l’indirizzo internet del tuo dispositivo. La tua posizione non la riceve nessuno.') + '<p class="privs__a"><a id="privA" href="privacy/" target="_blank" rel="noopener">La pagina completa sui tuoi dati<i class="ti ti-external-link" aria-hidden="true"></i></a><span>Le stesse cose per esteso, più tutto quello che riguarda Google.</span></p>' : ''}
    <button class="sf-btn sf-btn--primary" id="privOk">Ho capito</button></div>`);
  $('x').onclick = close; $('privOk').onclick = close;
}
quiB.onclick = () => quiTocca('mappa');
quiBtn(); quiPos();
/* il puntino si riaccende da solo soltanto se la persona lo aveva acceso e il permesso c'è ancora: qui non si chiede mai */
if (quiVuole && 'geolocation' in navigator) geoPerm().then(s => { if (s === 'granted' && quiVuole && !qui) quiVia('zitto'); });
/* a pagina nascosta il telefono non viene più interrogato; quando torna in vista il puntino riparte */
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (quiStato === 'acceso') quiFerma(); return; } if (quiStato === 'acceso' && quiW == null) quiVia('zitto'); });
let toolsX = 0;
const fromRow = sort => `<div class="fromrow"><button class="from${origin() ? '' : ' is-no'}" id="fromBtn" aria-label="${origin() ? 'Parto da ' + esc(homeName()) + ': cambia' : 'Da dove parti? Dillo per vedere i chilometri'}"><i class="ti ti-current-location" aria-hidden="true"></i><span>${origin() ? 'da <b>' + esc(homeName()) + '</b>' : 'da dove parti?'}</span></button>${sort ? `<button class="nearbtn" id="nearBtn" aria-pressed="${near && !!origin()}" aria-label="Ordina dal più vicino"><i class="ti ti-arrows-sort" aria-hidden="true"></i>più vicini</button>` : ''}${kidsPage() ? (only === 'kids' ? `<button class="nearbtn" id="freeBtn" aria-pressed="${kidsFree}"><i class="ti ti-gift" aria-hidden="true"></i>gratis</button>` : '') : SPEC[only] && !q.trim() ? `<button class="nearbtn" id="allDaysBtn"><i class="ti ti-calendar" aria-hidden="true"></i>tutti i giorni</button>` : ''}</div>`;
const wireFrom = () => { if ($('freeBtn')) $('freeBtn').onclick = () => { kidsFree = !kidsFree; render(); }; document.querySelectorAll('.agebtn').forEach(b => { b.onclick = () => { kidsAge = kidsAge === +b.dataset.a ? null : +b.dataset.a; render(); }; }); if ($('allDaysBtn')) $('allDaysBtn').onclick = () => { kidsAll = true; drawDays(); render(); $('panel').scrollTop = 0; };
  if ($('fromBtn')) $('fromBtn').onclick = () => openHome('resta'); if ($('nearBtn')) $('nearBtn').onclick = () => { if (!origin()) { vuoleVicini = true; return openHome('resta'); } near = !near; store.set('near', near); render(); }; };
/* v45 · scegliere un comune spegne il puntino: il punto di partenza è uno solo, l'ultimo scelto */
const setHome = h => { const dopo = quiDopo; quiDopo = 'mappa'; if (qui || quiStato === 'cerca') quiSpegni(true); home = h; store.set('home', h); if (h && vuoleVicini) { near = true; store.set('near', true); } vuoleVicini = false; meDraw(); close();
  toast(h ? 'Ora i chilometri partono da ' + h.n + '.' : 'Tolto: i chilometri non si vedono più.'); if (h && typeof dopo === 'string' && dopo !== 'mappa' && dopo !== 'resta' && byId(dopo)) open(dopo); };
function openHome(dopo = 'resta') {
  quiDopo = dopo; closeMark(); selected = null; line(null);
  const quick = ['Udine', 'Trieste', 'Pordenone', 'Gorizia'];
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="homepick"><h2 class="sf-title">Da dove parti?</h2>
    <p class="sf-small">Serve a contare i chilometri. ${qui ? 'Ora parti da <b>dove sei</b>.' : home ? `Ora parti da <b>${esc(home.n)}</b>.` : 'Per ora da nessun posto: i chilometri non si vedono.'}</p>
    ${qui ? '' : '<button class="sf-btn sf-btn--primary" id="hgeo"><i class="ti ti-current-location" aria-hidden="true"></i>Usa dove sono adesso</button>' + quiLucchetto()}
    <label class="sf-field"><span>${qui ? 'Oppure scegli un comune (spegne il puntino)' : 'Oppure scegli un comune'}</span><input class="sf-input" id="hq" autocomplete="off" placeholder="Es. Codroipo"></label>
    <div class="hlist" id="hl"></div>
    <p class="sf-small homepick__n">Il comune che scegli resta salvato solo su questo dispositivo.</p>
    ${home && !qui ? `<button class="sf-btn" id="hno">Togli ${esc(home.n)}</button>` : ''}</div>`);
  const draw = () => { const n = nrm($('hq').value);
    const hits = (n ? TW.filter(t => nrm(t[0]).includes(n)).sort((a, b) => nrm(b[0]).startsWith(n) - nrm(a[0]).startsWith(n)) : TW.filter(t => quick.includes(t[0])).sort((a, b) => quick.indexOf(a[0]) - quick.indexOf(b[0]))).slice(0, 8);
    $('hl').innerHTML = hits.map(t => `<button data-i="${TW.indexOf(t)}"><b>${esc(t[0])}</b><small>${esc(t[1])}</small></button>`).join('') || '<p class="sf-small">Nessun comune con questo nome. Controlla come l’hai scritto.</p>'; };
  draw(); $('hq').oninput = draw; $('x').onclick = close;
  $('hl').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const t = TW[+b.dataset.i]; setHome({ n: t[0], ll: [t[2], t[3]] }); };
  if ($('hno')) $('hno').onclick = () => setHome(null);
  if ($('hgeo')) $('hgeo').onclick = () => { const d = quiDopo; close(); quiDopo = d; if (!('geolocation' in navigator)) return openQuiNo('assente'); geoPerm().then(p => p === 'denied' ? openQuiNo('negato') : quiVia('mano')); };
}
const byDay = (ev, rec) => { const m = new Map(); ev.slice().sort((a, b) => a.s - b.s).forEach(e => { const k = Math.max(0, dayOff(Math.max(e.s, Date.now()) - (e.s > Date.now() ? 6 * H : 0))); if (!m.has(k)) m.set(k, []); m.get(k).push(e); });
  if (rec && m.size) { const hi = Math.max(...m.keys()); for (let k = 7; k <= hi; k++) if (!m.has(k) && recOn(k).length) m.set(k, []); }
  return [...m].sort((a, b) => a[0] - b[0]).map(([k, rows]) => (rows.length ? block(dayLabel(k), rows) : `<div class="group">${dayLabel(k)}</div>`) + (rec ? recBlock(k, true) : '')).join(''); };
const block = (title, rows) => rows.length ? `<div class="group">${title} · ${rows.length}</div>${rows.map(row).join('')}` : '';
let lunghiOn = false, lunghiK = '';
const lunghiBlock = rows => { const tutti = lunghiOn || !!q.trim() || rows.length <= 6;
  return `<div class="group is-lunghi">Aperti più giorni · ${rows.length}</div><p class="sf-small lunghi-lead">Presepi, mostre, mercatini: durano più giorni, vacci quando vuoi. In cima quelli che finiscono prima.</p>${(tutti ? rows : rows.slice(0, 4)).map(row).join('')}${tutti ? '' : `<button class="sf-btn morepoi" id="moreLunghi"><i class="ti ti-chevron-down" aria-hidden="true"></i>Mostra tutti i ${rows.length}</button>`}`; };
/* v40 · «Dagli utenti» senza niente: non è che mancano gli eventi, è che nessuno ha ancora attaccato. Lo si dice e si invita a farlo */
const vuotoUtenti = (d, nxBtn) => { const g = when === 'now' ? 'adesso' : when === 0 ? 'oggi' : when === 1 ? 'domani' : when === 'later' ? 'i prossimi giorni' : GGL[d.getDay()] + ' ' + d.getDate();
  return `<div class="empty sf-body is-invito">${foglio('lato', 'ill-empty')}Nessuno ha ancora attaccato niente per ${g}. Fallo tu per primo: un ritrovo, una partita, una cosa che hai visto.</div><button class="sf-btn sf-btn--primary gonext" id="goAttacca"><i class="ti ti-pin" aria-hidden="true"></i>Attacca qualcosa</button>${nxBtn.replace('sf-btn--primary ', '')}`; };
/* v41 · il riquadro dell'accesso nel Profilo. Da ospite: il pulsante e due righe su cosa arriva da Google.
   Da dentro: chi sei (nome ed email li vede solo la persona), la foto profilo, e come uscire */
const accBlock = () => { if (!conGoogle()) return ''; const w = cloud.who();
  if (!w || w.anon) return `<div class="acc is-lock" id="acc"><div class="acc__chi"><button type="button" class="face is-big is-lock" id="accFace" aria-label="Foto profilo: si sblocca entrando con Google"><i class="ti ti-camera" aria-hidden="true"></i><i class="ti ti-lock" aria-hidden="true"></i></button><p class="acc__t"><b>Foto profilo e foto sui pin</b><span>Si sbloccano entrando con Google: serve solo per quello. Pin e soprannome restano i tuoi.</span></p></div><div class="gbox" id="accG" hidden></div><button class="sf-btn gnero" id="accIn" type="button"><i class="ti ti-login-2" aria-hidden="true"></i>Continua con Google</button><p class="sf-small acc__n">Da Google ci arrivano solo nome, email e immagine dell’account. Li vedi solo tu: agli altri resta il soprannome, e la foto profilo la scegli tu.</p></div>`;
  const chi = [w.name, w.email].filter(Boolean).map(esc).join(' · ');
  return `<div class="acc is-in" id="acc"><div class="acc__chi">${face(myFace, 'is-big') || '<span class="face is-big is-none" aria-hidden="true"><i class="ti ti-user"></i></span>'}<p class="acc__t"><b>Sei dentro con Google</b>${chi ? `<span>${chi}</span>` : ''}<small>Nome ed email li vedi solo tu.</small></p></div>
      <div class="acc__foto"><label class="sf-btn ph-b"><i class="ti ti-camera" aria-hidden="true"></i>${myFace ? 'Cambia foto profilo' : 'Metti una foto profilo'}<input type="file" accept="image/*" id="avIn"></label>${myFace ? '<button class="sf-btn sf-btn--ghost" id="avX" type="button">Togli</button>' : ''}</div>
      <p class="sf-small acc__n">La foto profilo si vede piccola accanto al tuo soprannome, a tutti.</p><button class="sf-btn sf-btn--ghost acc__out" id="accOut" type="button">Esci</button></div>`; };
const avErr = err => { console.warn(err); if ($('acc')) $('acc').classList.remove('is-busy'); toast(err && err.code === 'no-profile' ? 'Prima scegli un soprannome, qui sopra.' : err && err.code === 'anon' ? 'Per la foto profilo entra con Google.' : 'Non sono riuscito a salvare la foto: riprova tra poco.', 4000); };
const avFatto = (p, t) => { myFace = p || null; store.set('face', myFace); toast(t); sync(); if (view === 'me') drawPanel(); };
const accWire = () => {
  if ($('accIn')) $('accIn').onclick = () => entra({ vista: 'me' }); gmonta($('accG'), $('accIn'), { vista: 'me' });
  if ($('accFace')) $('accFace').onclick = () => { const g = $('accG'); if (g && !g.hidden && !g.classList.contains('is-wait')) { g.classList.remove('is-qui'); void g.offsetWidth; g.classList.add('is-qui'); return toast('Tocca «Continua con Google», qui sotto.', 3500); } entra({ vista: 'me' }); };
  if ($('accOut')) $('accOut').onclick = () => { const b = $('accOut'); if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = 'Sicuro? Tocca ancora per uscire'; setTimeout(() => { if (b.isConnected) { delete b.dataset.ok; b.textContent = 'Esci'; } }, 4000); return; }
    cloud.logout().then(ok => { if (ok === false) return toast('Qui non sei entrato con Google.'); myFace = null; store.set('face', null); toast('Sei uscito. I tuoi pin restano sulla mappa: li ritrovi rientrando con Google.', 5000); sync(); render(); }, fail); };
  /* la foto profilo: ritagliata quadrata al centro e ridotta a 256 px sul dispositivo, poi caricata */
  if ($('avIn')) $('avIn').onchange = () => { const f = $('avIn').files && $('avIn').files[0]; if (!f) return; if (!/^image\//.test(f.type)) return toast('Scegli una foto.');
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { let d = null; try { const k = Math.min(im.naturalWidth, im.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = 256;
        cv.getContext('2d').drawImage(im, (im.naturalWidth - k) / 2, (im.naturalHeight - k) / 2, k, k, 0, 0, 256, 256); d = cv.toDataURL('image/jpeg', 0.82); } catch (err) { d = null; }
      URL.revokeObjectURL(u); if (!d) return toast('Non riesco a leggere questa foto.');
      if ($('acc')) $('acc').classList.add('is-busy'); cloud.setAvatar(d).then(p => avFatto(p, 'Foto profilo messa.'), avErr); };
    im.onerror = () => { URL.revokeObjectURL(u); toast('Non riesco a leggere questa foto.'); };
    im.src = u; };
  if ($('avX')) $('avX').onclick = () => { if ($('acc')) $('acc').classList.add('is-busy'); cloud.setAvatar(null).then(() => avFatto(null, 'Foto profilo tolta.'), avErr); };
};
/* v41 · mettere sfuei sul telefono: l'oggetto SFInstall lo dà il sito (installa.js). Qui solo le parole e il pulsante */
const inst = window.SFInstall || null;
const instStato = () => { try { if (!inst || inst.done()) return ''; return inst.can() ? 'ready' : inst.ios ? 'ios' : (inst.state ? inst.state() : ''); } catch (err) { return ''; } };
const instCome = (st, id) => st === 'ready' ? `<button class="sf-btn sf-btn--primary" id="${id}" type="button"><i class="ti ti-download" aria-hidden="true"></i>${wide.matches ? 'Installala adesso' : 'Mettila sul telefono'}</button>`
    : st === 'ios' ? '<ol class="inst__passi"><li>Tocca <b>Condividi</b>: il quadrato con la freccia in su. Se non lo vedi, sta dietro i tre puntini.</li><li>Scegli <b>Aggiungi alla schermata Home</b>.</li></ol>'
    : st === 'inapp' ? '<span class="inst__nota">Da qui dentro non si può. Apri sfuei nel browser (nel menu c’è «Apri nel browser») e riprova da lì.</span>'
    : st === 'manual' ? `<span class="inst__nota">${wide.matches ? 'Apri il menu del browser e scegli <b>Installa</b>. In Safari è <b>Aggiungi al Dock</b>, nel menu File.' : 'Apri il menu del browser e scegli <b>Installa app</b> oppure <b>Aggiungi a schermata Home</b>.'}</span>` : '';
/* v46.17 · donazioni: un collegamento e basta. Qui dentro non si paga niente: si apre la pagina del servizio (DONA[1]) in un'altra scheda */
const DONA = ["https://ko-fi.com/sfuei2027", "Ko-fi"];
const donaBlock = () => DONA[0] ? `<div class="gira dona" id="dona"><i class="dona__tz" aria-hidden="true">${ART.tazzina || ''}</i><p><b>Offri un caffè a sfuei</b><span>Niente pubblicità, niente dati venduti: qui si va avanti a caffè.</span></p><a class="sf-btn sf-btn--primary dona__b" id="donaB" href="${esc(DONA[0])}" target="_blank" rel="noopener noreferrer">${ART.tazzina || ''}offri un caffè</a><small class="dona__n">Si apre ${esc(DONA[1])}, un sito a parte. Sei tu a decidere quanto, e sfuei resta gratis lo stesso.</small></div>` : '';
const donaRiga = () => DONA[0] ? `<p class="spinta-m__n spinta-m__d"><i class="dona__tz" aria-hidden="true">${ART.tazzina || ''}</i><a id="donaR" href="${esc(DONA[0])}" target="_blank" rel="noopener noreferrer">Offri un caffè a sfuei</a></p>` : '';
const instBlock = () => { const come = instCome(instStato(), 'instB');
  return come ? `<div class="gira inst" id="inst"><p><b>${wide.matches ? 'Scarica sfuei' : 'Metti sfuei sul telefono'}</b><span>${wide.matches ? 'Un’icona tra le tue app, e si apre in una finestra tutta sua.' : 'Un’icona tra le tue app, e si apre a tutto schermo.'}</span></p>${come}</div>` : ''; };
const instChiedi = () => { try { inst.ask().then(ok => { if (ok) toast('Fatto! La trovi tra le tue app.', 4000); if (view === 'me') drawPanel(); if (window.__spinta) window.__spinta.posa(); }, err => console.warn(err)); } catch (err) { console.warn(err); } };
const instWire = () => { if ($('instB')) $('instB').onclick = instChiedi; };
if (inst) addEventListener('sf-install', () => { if (view === 'me' && !document.activeElement?.matches?.('input,textarea')) drawPanel(); });
function drawPanel() {
  const p = $('panel'), v = view === 'map' ? 'list' : view;
  if (v !== 'me') p._me = null;
  p.classList.toggle('is-on', view !== 'map');
  $('app').classList.toggle('on-board', view !== 'map'); $('app').dataset.view = view;
  if (v === 'list') { const vicini = near && !!origin();
    const list = visible(), timed = list.filter(e => isFinite(e.e)), F = q.trim() ? find(q.trim().toLowerCase()) : null, evAll = timed, ev = F ? evAll.filter(e => !F.around.has(e.id)) : evAll, aro = F ? evAll.filter(e => F.around.has(e.id)).sort((x, y) => x.s - y.s) : [], d = new Date(); if (typeof when === 'number') d.setDate(d.getDate() + when);
    const nx = ev.length ? null : nextDay();
    /* v39 · con gli eventi automatici un giorno ne ha più di cento, e quattro su cinque sono presepi, mostre e mercatini aperti per settimane:
       stanno in un gruppo a parte in fondo, chiuso, così in cima resta quello che succede a un'ora precisa. Sotto gli otto non vale la pena */
    const piuGiorni = (typeof when === 'number' || when === 'now') && !vicini && !kidsPage() ? ev.filter(lungo).sort((a, b) => a.e - b.e || a.s - b.s) : [], aParte = piuGiorni.length > 8;
    { const kL = when + '|' + only; if (kL !== lunghiK) { lunghiK = kL; lunghiOn = false; } }
    const nxBtn = nx ? `<button class="sf-btn sf-btn--primary gonext" id="goNext" data-o="${nx.o}"><i class="ti ti-arrow-right" aria-hidden="true"></i>${nx.o === 'later' ? 'Guarda più avanti' : 'Vai a ' + nx.n}</button>` : '';
    const nEv = ev.length, nSt = ev.filter(star).length, kd = only === 'kids' ? ' per i più piccoli' : only === 'sagre' ? ' tra le sagre' : '';
    const tags = Object.entries(ev.reduce((o, e) => { const h = hash(e); if (h) o[h] = (o[h] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const showFrom = only !== 'note' && (list.length > 0 || !!SPEC[only]), showTags = tags.length > 1 || (tags.length > 0 && q.trim()[0] === '#');
    const KP = kidsPage(), nFree = ev.filter(e => e.price && e.price[0] === 'f').length;
    const title = only === 'note' ? 'Note' : KP ? SPEC[only].n : only === 'poi' && !q.trim() ? 'Posti e leggende' : q.trim() ? (q.trim()[0] === '#' ? esc(q.trim()) : 'Risultati') : when === 'later' ? 'Più avanti' : when === 'now' ? 'Adesso' : when === 0 ? 'Oggi' : GG[d.getDay()] + ' ' + d.getDate();
    p.innerHTML = `<div class="phead"><h2 class="sf-title">${title}</h2><p class="sf-small lead">${only === 'note' ? 'Lasciate dalle persone. Restano sulla mappa finché sono utili.' : KP && only === 'sagre' ? (nEv ? (nEv === 1 ? '1 sagra' : nEv + ' sagre') + ' in programma, da oggi al ' + (y => y.getDate() + ' ' + MESI[y.getMonth()])(new Date(Math.max(...ev.map(e => e.s)))) + '.' : 'Per ora non c’è nessuna sagra in programma.') : KP ? (nEv ? (nEv === 1 ? '1 cosa' : nEv + ' cose') + (kidsFree ? ' gratis' : '') + ' da fare con i bambini' + (kidsAge != null ? ' ' + AGES[kidsAge][3] : '') + ', da oggi al ' + (y => y.getDate() + ' ' + MESI[y.getMonth()])(new Date(Math.max(...ev.map(e => e.s)))) + '.' + (!kidsFree && nFree ? (nFree === 1 ? ' Una è gratis.' : ' ' + nFree + ' sono gratis.') : '') + ageNote() : 'Per ora non c’è niente' + (kidsFree ? ' di gratuito' : '') + ' in programma per i più piccoli' + (kidsAge != null ? ' ' + AGES[kidsAge][3] : '') + '.' + ageNote()) : only === 'poi' && !q.trim() ? list.filter(isPlace).length + ' luoghi tra piazze, castelli, riti e leggende, ognuno con le sue fonti.' : q.trim() ? (F.fix ? `Con «${esc(q.trim())}» non trovo niente: ti mostro «${esc(F.fix)}». ` : '') + (!list.length ? 'Ricerca in tutte le date, anche oltre questi sette giorni.' : (F.wl ? WLAB[F.wl] + ': ' : '') + (list.length === 1 ? '1 risultato' : list.length + ' risultati') + (F.wl ? '.' : ' in tutte le date.')) : only === 'utenti' && !nEv ? 'Qui sta quello che attaccano le persone: ritrovi, partite, cose viste in giro.' + (nx ? (nx.o === 'later' ? ' Qualcosa c’è più avanti.' : ' Il primo è ' + nx.n + '.') : '') : !nEv ? (when === 'now' ? 'In questo momento non c’è niente in corso' : when === 'later' ? 'Più avanti non c’è ancora niente' + kd + ' in programma' : 'Per questo giorno non c’è ancora niente' + kd + ' in programma') + (nx ? (nx.o === 'later' ? '. Qualcosa c’è più avanti.' : '. Il primo è ' + nx.n + '.') : '.') : when === 'later' ? (nEv === 1 ? '1 evento' : nEv + ' eventi') + kd + ' ' + (a => { const x = new Date(Math.min(...ev.map(e => e.s))), y = new Date(Math.max(...ev.map(e => e.s))); return 'dal ' + x.getDate() + ' ' + MESI[x.getMonth()] + ' al ' + y.getDate() + ' ' + MESI[y.getMonth()] + ', giorno per giorno.'; })() : nEv === 1 ? '1 evento' + kd + ' in Friuli' + (nSt ? ', di musica e cultura.' : '.') : nEv + ' eventi' + kd + ' in Friuli' + (nSt === nEv ? ', tutti di musica e cultura.' : nSt ? ', di cui ' + nSt + ' di musica e cultura.' : '.')}</p></div>${koBox()}${KP && only === 'kids' ? agesRow() : ''}${showFrom || showTags ? `<div class="tools" id="tools">${showFrom ? fromRow(true) : ''}${showTags ? `<div class="tagsrow" id="tagsrow">${tags.map(([h, n]) => `<button data-h="${esc(h)}" class="${q.trim().toLowerCase() === h ? 'is-on' : ''}">${esc(h)}<small>${n}</small></button>`).join('')}</div>` : ''}</div>` : ''}${list.length ? nxBtn : ''}
      ${only === 'note' ? marksBlock() : ''}
      ${vicini ? block('Dal più vicino', ev.slice().sort(byDist)) : KP ? byDay(ev, false) : when === 'later' && !q.trim() ? byDay(ev, !only) : block('In corso', ev.filter(isLive)) + block('Musica e cultura', ev.filter(e => !isLive(e) && star(e) && !(aParte && lungo(e)))) + block('Altro in programma', ev.filter(e => !isLive(e) && !star(e) && !(aParte && lungo(e)))) + (aParte ? lunghiBlock(piuGiorni) : '')}${typeof when === 'number' && !only && !q.trim() ? recBlock(when) : ''}${block('Nei dintorni, entro 12 km', aro)}${only === 'poi' || q.trim() ? (vicini ? block('Posti, dal più vicino', list.filter(e => !isFinite(e.e)).sort(byDist)) : Object.entries(PC).map(([k, c]) => block(c.n, list.filter(e => isPlace(e) && e.pk === k))).join('') + block('Posti segnalati', list.filter(e => !isFinite(e.e) && !e.pk)))
        : block(vicini ? 'Posti qui vicino' : 'Posti da vedere', vicini ? list.filter(e => !isFinite(e.e)).sort(byDist).slice(0, 5) : list.filter(e => !isFinite(e.e) && (!e.pk || e.r === 1)).slice(0, 5)) + (PLACES.length && !only ? `<button class="sf-btn morepoi" id="morePoi"><i class="ti ti-map-search" aria-hidden="true"></i>Tutti i ${PLACES.length} posti e le leggende</button>` : '')}
      ${only === 'poi' && !q.trim() && LORE.length ? `<div class="group is-lore">Si racconta in Friuli · ${LORE.length}</div><p class="sf-small lore-lead">Creature, fiabe, riti e storie che non stanno in un punto solo. Tocca un titolo per leggerla.</p>${loreBlock(LORE)}` : ''}
      ${only !== 'note' && loreHit(q).length ? `<div class="group is-lore">Si racconta in Friuli · ${loreHit(q).length}</div>${loreHit(q).map(loreCard).join('')}` : ''}
      ${list.length || only === 'note' || loreHit(q).length ? '' : only === 'utenti' && !q.trim() ? vuotoUtenti(d, nxBtn) : nx && !q.trim() ? foglio('lato', 'ill-empty') + nxBtn : `<div class="empty sf-body">${foglio('lato', 'ill-empty')}${q.trim() ? `Niente che si chiami «${esc(q.trim())}». Controlla come l’hai scritto oppure cerca un paese. Puoi anche scrivere «stasera», «domani» o «gratis».` : ((ev.length ? '' : 'Per questo momento non ho eventi veri caricati. ') + 'Prova un altro giorno o un’altra categoria.')}</div>`}`;
    wireFrom();
    if ($('tools')) { $('tools').scrollLeft = toolsX; $('tools').onscroll = () => { toolsX = $('tools').scrollLeft; }; $('tools').addEventListener('wheel', ev => { if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && $('tools').scrollWidth > $('tools').clientWidth) { $('tools').scrollLeft += ev.deltaY; ev.preventDefault(); } }, { passive: false }); }
    if ($('goAttacca')) $('goAttacca').onclick = () => startPlace('pin');
    if ($('goNext')) $('goNext').onclick = () => { when = $('goNext').dataset.o === 'later' ? 'later' : +$('goNext').dataset.o; drawDays(); render(); $('panel').scrollTop = 0; };
    if ($('tagsrow')) $('tagsrow').onclick = ev => { const b = ev.target.closest('button'); if (b) { byHash(b.dataset.h); render(); } };
    if ($('morePoi')) $('morePoi').onclick = () => { setOnly('poi'); $('panel').scrollTop = 0; };
    if ($('moreLunghi')) $('moreLunghi').onclick = () => { const y = $('panel').scrollTop; lunghiOn = true; drawPanel(); $('panel').scrollTop = y; };
    p.querySelectorAll('[data-mark]').forEach(b => { b.onclick = () => { if (!wide.matches) setView('map'); openMark(b.dataset.mark); }; });
  } else if (v === 'saved') {
    const list = all().filter(e => going.includes(e.id)).sort((a, b) => a.s - b.s);
    p.innerHTML = `<h2 class="sf-title">Ci vado</h2><p class="sf-small lead">Gli eventi dove hai detto che vai.</p>
      ${list.length ? list.map(row).join('') : `<div class="empty sf-body">Ancora niente. Apri un evento e premi «Ci vado».</div>`}`;
  } else {
    const pins = (cloud ? R.pins.filter(e => e.mine) : mine).filter(e => e.e > Date.now()), wrote = Object.values(myNotes).reduce((n, a) => n + a.length, 0), F = favList();
    const fsub = (t, a, f) => a.length ? (F.kinds > 1 ? `<div class="group is-sub">${t} · ${a.length}</div>` : '') + a.map(f).join('') : '';
    const H = `<h2 class="sf-title">Profilo</h2><p class="sf-small lead">Il nome con cui firmi pin e messaggi, e il posto da cui parti.</p>
      <form class="nick" id="nickF"><label class="sf-field"><span>Soprannome</span><input class="sf-input" id="nick" maxlength="20" placeholder="Es. marta.ud" value="${esc(nick)}"></label><button class="sf-btn sf-btn--primary">Salva</button></form>
      ${accBlock()}
      <div class="timbrini" id="conti">${[['fav', 'cuorepieno', F.n, 'preferiti'], ['pin', 'puntina', pins.length, 'pin'], ['go', 'passi', going.length, 'ci vado'], ['msg', 'fumetti', wrote, 'messaggi']].map(([k, ic, n, t]) => `<button type="button" data-k="${k}" class="${n ? '' : 'is-0'}" aria-label="${t}: ${n || 'ancora niente'}"${k === 'msg' ? ' tabindex="-1"' : ''}><span class="timbrini__o" aria-hidden="true">${ART[ic] || ''}</span>${n ? `<b aria-hidden="true">${n}</b>` : ''}<small aria-hidden="true">${t}</small></button>`).join('')}</div>
      ${posBlock()}
      <div class="gira"><i class="gira__fg" aria-hidden="true">${foglio('lato')}</i><p><b>Fai girare sfuei</b><span>È la nostra mappa: più siamo, più si riempie.</span></p><div class="gira__o" id="giraO">${giraOpz()}</div></div>
      ${instBlock()}
      ${donaBlock()}
      ${privBlock()}
      <div class="group is-favs" id="gFav">${heart(true)}Preferiti · ${F.n}</div>
      ${F.n ? fsub('Eventi', F.ev, row) + fsub('Posti', F.pl, row) + fsub('Note', F.nt, mrow) + '<p class="sf-small fav-foot">Tocca una voce e ti porto lì sulla mappa. Gli eventi escono da soli quando finiscono.</p>'
        : `<div class="empty sf-body fav-empty">${heart(false)}Ancora nessun preferito. Apri un evento, un posto o una nota e tocca il cuore.</div>`}
      <div class="group" id="gPin">I tuoi pin · ${pins.length}</div>
      ${pins.length ? pins.map(row).join('') : `<div class="empty sf-body" style="margin-top:12px">Non hai ancora attaccato niente. Premi «Attacca» sulla mappa.</div>`}
      <p class="sf-small" style="color:var(--text-muted);margin-top:24px">${cloud ? 'Pin, messaggi, voti e soprannome li vede chi usa la mappa. La tua posizione no: resta su questo dispositivo.' : 'In questo prototipo pin, messaggi e profilo restano solo su questo dispositivo.'}</p>`;
    /* v46.12: da ospite, col pulsante di Google montato, un Profilo identico non si riscrive (il pulsante è un iframe: se sparisce mentre la sua finestrella è aperta, l'accesso si perde) */
    { const g = $('accG'); if (g && g.isConnected && !g.hidden && (p._me === H || g.dataset.google === 'finestra')) return; }   /* 'finestra': lo mette cloud.js dal clic fino alla risposta di Google */
    p._me = H; p.innerHTML = H;
    accWire(); instWire(); privWire();
    $('conti').onclick = ev => { const b = ev.target.closest('button'), k = b && b.dataset.k; if (k === 'go') setView('saved'); else if (k === 'fav' || k === 'pin') $(k === 'fav' ? 'gFav' : 'gPin').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); };   /* v43 · i numeri portano alle loro liste */
    $('nickF').onsubmit = ev => { ev.preventDefault(); nick = $('nick').value.trim().replace(/^@/, '').slice(0, 24); store.set('nick', nick); toast(nick ? 'Mandi @' + nick + '!' : 'Soprannome tolto.'); if (cloud && nick) cloud.nick(nick).then(sync, fail); };
    p.querySelectorAll('[data-mark]').forEach(b => { b.onclick = () => { if (q.trim()) { q = ''; $('q').value = ''; } if (only && only !== 'note') setOnly(null); if (!wide.matches) setView('map'); openMark(b.dataset.mark); }; });
  }
}
$('panel').onclick = ev => { const b = ev.target.closest('[data-poi]'); if (b) { if (!wide.matches) setView('map'); return open(b.dataset.poi); } const r = ev.target.closest('.row'); if (r) { const t = byId(r.dataset.id); if (t && (view === 'me' || view === 'saved')) reveal(t); open(r.dataset.id); } };

function drawRail() {
  const fin = visible().filter(e => isFinite(e.e)), list = fin.slice(0, 12);
  $('dock').classList.toggle('no-rail', !list.length);
  $('rail').innerHTML = list.map(e => `<button class="mini ${e.user ? 'is-user' : ''}" data-id="${esc(e.id)}"><span class="sf-card__tape" aria-hidden="true" ${e.user ? 'style="background:var(--cat-utenti)"' : ''}></span>
    <span class="sf-card__row"><span class="sf-cat c-${e.c}">${csym(e.c)}${CATS[e.c].n}</span>${isLive(e) ? `<span class="sf-tag"><span class="sf-dot" aria-hidden="true"></span>${left(e) <= 30 ? '-' + left(e) + "'" : 'Live'}</span>` : ''}</span>
    ${e.ph ? `<img class="mini-ph" src="${esc(e.ph)}" alt="">` : ''}<h3>${esc(e.t)}</h3><span class="sf-meta">${esc(dayName(e.s) + (e.f === 't' ? '' : ' ' + hm(e.s)))}${hash(e) ? ` · <b class="hash">${esc(hash(e))}</b>` : e.tag ? ' · ' + esc(e.tag) : ''}</span><span class="sf-meta addr">${esc(e.a || e.p)}</span>${price(e)}</button>`).join('');
}
$('rail').onclick = ev => { const b = ev.target.closest('.mini'); if (b) open(b.dataset.id); };

function setView(v, redraw = true) {
  view = v;
  if (redraw) { back = null; selected = null; sheet(''); line(null); render(); } else drawTabs();
  hdReset();
}
function drawTabs() {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('is-active', b.dataset.v === view || (wide.matches && view === 'map' && b.dataset.v === 'list')));
}
document.querySelector('.tabs').onclick = ev => { const b = ev.target.closest('button'); if (b) setView(b.dataset.v); };
wide.addEventListener('change', () => { render(); map.resize(); });

/* ---------- note sulla mappa: puntini piccoli, restano finché sono utili ---------- */
const allMarks = () => cloud ? R.marks : myMarks;
const myVote = m => cloud ? (m.my || 0) : (mvotes[m.id] || 0);
const ups = m => (m.up || 0) + (!cloud && myVote(m) > 0 ? 1 : 0);
const dns = m => (m.dn || 0) + (!cloud && myVote(m) < 0 ? 1 : 0);
const mscore = m => ups(m) - dns(m);
const mlevel = m => { const s = mscore(m); return s < 0 ? 0 : s < 3 ? 1 : s < 10 ? 2 : 3; };
const GONE = -3;   // sotto questo punteggio la nota si stacca
const ago = t => { const d = Math.floor((Date.now() - t) / (24 * H)); return d <= 0 ? 'oggi' : d === 1 ? 'ieri' : d < 30 ? d + ' giorni fa' : Math.floor(d / 30) === 1 ? 'un mese fa' : Math.floor(d / 30) + ' mesi fa'; };
let markEls = [], pop = null, popId = null;
function drawMarks() {
  markEls.forEach(m => m.remove()); markEls = [];
  if (!cats.has('note')) { closeMark(); return; }
  const z = map.getZoom(), needle = q.trim().toLowerCase();
  allMarks().filter(m => mscore(m) > GONE && (m.id === popId || isFav(m.id, 1) || ((z >= 8.6 || mlevel(m) >= 2) && (z >= 7.4 || mlevel(m) >= 3))) && (!needle || (F => F.toks.every(k => nrm(m.t + ' ' + m.u).includes(k)))(find(needle))))
    .sort((a, b) => mscore(a) - mscore(b)).forEach(m => {
      const el = document.createElement('button');
      const fv = isFav(m.id, 1);
      el.className = 'dot l' + mlevel(m) + (m.id === popId ? ' is-on' : '') + (fv ? ' is-fav' : '') + (fv && favNew === 'n:' + m.id ? ' is-new' : ''); el.setAttribute('aria-label', (fv ? 'Tra i tuoi preferiti. ' : '') + 'Nota: ' + m.t);
      if (fv) el.innerHTML = heart(true);
      el.onclick = ev => { ev.stopPropagation(); openMark(m.id); };
      markEls.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(m.ll).addTo(map));
    });
}
/* i preferiti che esistono ancora, per tipo. Quelli di un evento finito si tolgono qui */
function favList() {
  const now = Date.now(), keep = favs.filter(f => !(f.e && f.e < now)); if (keep.length !== favs.length) { favs = keep; store.set('favs', favs); }
  const ev = [], pl = [], nt = [];
  favs.forEach(f => { if (f.n) { const m = allMarks().find(x => x.id === f.id && mscore(x) > GONE); if (m) nt.push(m); } else { const e = byId(f.id); if (e) (isFinite(e.e) ? ev : pl).push(e); } });
  ev.sort((a, b) => a.s - b.s);
  return { ev, pl, nt, n: ev.length + pl.length + nt.length, kinds: !!ev.length + !!pl.length + !!nt.length };
}
/* far comparire sulla mappa quello che si apre da Profilo o da «Ci vado»: via la ricerca e il filtro che lo nascondono, e si va al suo giorno */
const reveal = e => { if (q.trim()) { q = ''; $('q').value = ''; } if (only && !(SPEC[only] ? SPEC[only].is(e) : cats.has(e.c))) setOnly(null); showDay(e); };
const mrow = m => `<button class="mrow l${mlevel(m)}" data-mark="${esc(m.id)}"><span class="dot l${mlevel(m)}" aria-hidden="true"></span><span class="mrow-t">${esc(m.t)}${isFav(m.id, 1) ? heart(true, 'in-t') : ''}</span><span class="mrow-n"><i class="ti ti-thumb-up" aria-hidden="true"></i>${ups(m)}</span></button>`;
function marksBlock() {
  const list = allMarks().filter(m => mscore(m) > GONE).sort((a, b) => mscore(b) - mscore(a));
  return `<div class="group">Note sulla mappa · ${list.length}</div>` + (list.length ? list.map(mrow).join('')
    : '<div class="empty sf-body">Ancora nessuna nota. Premi «Attacca» sulla mappa e scegli Nota.</div>');
}
function closeMark() { popId = null; if (pop) { const p = pop; pop = null; p.remove(); } }
function markHtml(m) {
  const v = myVote(m), own = cloud ? m.mine : myMarks.some(x => x.id === m.id), fv = isFav(m.id, 1);
  return `<div class="pn l${mlevel(m)}"><span class="pn-pin" aria-hidden="true"></span><button data-fav="1" class="pn-fav ${fv ? 'is-on' : ''} ${fv && favNew === 'n:' + m.id ? 'is-new' : ''}" aria-pressed="${fv}" aria-label="${fv ? 'Togli dai preferiti' : 'Metti nei preferiti'}">${heart(fv)}</button><p class="pn-t">${esc(m.t)}</p>
    <div class="pn-by">${face(own ? myFace || m.uf : m.uf)}@${esc(own ? me() : m.u)} · ${ago(m.at)}</div>
    <div class="pn-v">${own ? '' : `<button data-v="1" class="${v > 0 ? 'is-on' : ''}" aria-pressed="${v > 0}"><i class="ti ti-thumb-up" aria-hidden="true"></i>Utile <b>${ups(m)}</b></button>
      <button data-v="-1" class="${v < 0 ? 'is-on' : ''}" aria-pressed="${v < 0}"><i class="ti ti-thumb-down" aria-hidden="true"></i>Inutile <b>${dns(m)}</b></button>`}
      ${own ? `<span class="pn-s"><i class="ti ti-thumb-up" aria-hidden="true"></i>${ups(m)} · <i class="ti ti-thumb-down" aria-hidden="true"></i>${dns(m)}</span><button data-del="1"><i class="ti ti-trash" aria-hidden="true"></i>Stacca</button>` : ''}
      <a href="${gmaps(m)}" target="_blank" rel="noopener" aria-label="Portami lì"><i class="ti ti-route" aria-hidden="true"></i></a></div></div>`;
}
function openMark(id) {
  const m = allMarks().find(x => x.id === id); if (!m) return;
  if (selected) { selected = null; sheet(''); line(null); render(); }
  closeMark(); addMenu(false); popId = id;
  const box = document.createElement('div');
  const paint = () => { const cur = allMarks().find(x => x.id === id); if (!cur || mscore(cur) <= GONE) { closeMark(); drawMarks(); toast('Nota staccata: troppi “inutile”.'); return; } box.innerHTML = markHtml(cur); };
  box.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const cur = allMarks().find(x => x.id === id); if (!cur) return;
    if (b.dataset.del) { if (cloud) { R.marks = R.marks.filter(x => x.id !== id); cloud.delMark(id).then(sync, fail); } else { myMarks = myMarks.filter(x => x.id !== id); store.set('marks', myMarks); } closeMark(); drawMarks(); toast('Nota staccata.'); return; }
    if (b.dataset.fav) { const now = setFav(cur, 1); paint(); drawMarks(); toast(now ? 'Nei preferiti. Li ritrovi tutti nel Profilo.' : 'Tolto dai preferiti.'); return; }
    if (needNick()) return;
    const want = +b.dataset.v, v = myVote(cur) === want ? 0 : want;
    if (cloud) { const old = cur.my || 0; if (old > 0) cur.up--; if (old < 0) cur.dn--; if (v > 0) cur.up++; if (v < 0) cur.dn++; cur.my = v; cloud.voteMark(id, v).then(sync, fail); }
    else { v ? mvotes[id] = v : delete mvotes[id]; store.set('mvotes', mvotes); }
    paint(); drawMarks(); };
  paint(); if (!popId) return;
  pop = new maplibregl.Popup({ closeButton: false, maxWidth: '270px', offset: 12, className: 'note-pop', focusAfterOpen: false }).setLngLat(m.ll).setDOMContent(box).addTo(map);
  const mineP = pop; pop.on('close', () => { if (pop === mineP) { pop = null; popId = null; drawMarks(); } });
  drawMarks();
  const head = wide.matches ? 0 : document.querySelector('header').getBoundingClientRect().bottom, pt = map.project(m.ll), r = map.getContainer().getBoundingClientRect();
  if (pt.y < head + 190 || pt.y > r.height - 240 || pt.x < 140 || pt.x > r.width - 140) map.easeTo({ center: m.ll, offset: [0, wide.matches ? 60 : 70], duration: calm.matches ? 0 : 350 });
}
function markForm() {
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
  <form class="sf-form" id="mf" novalidate>
    <h2 class="sf-title">Lascia una nota</h2>
    <p class="sf-small mf-lead">Hai visto qualcosa di curioso? Un murale, uno scorcio, una dritta. Resta sulla mappa come un puntino finché la gente la trova utile.</p>
    <label class="mf-postit"><span class="sf-sr">Cosa hai visto</span><textarea id="mt" maxlength="140" rows="3" placeholder="Scrivi qui cosa hai visto…"></textarea><small id="mc">0 / 140</small></label>
    <span class="sf-err" id="mtErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scrivi almeno qualche parola.</span>
    <button class="sf-btn sf-btn--primary sf-btn--block" type="submit"><i class="ti ti-note" aria-hidden="true"></i>Lascia la nota</button>
  </form>`);
  $('x').onclick = close;
  $('mt').oninput = () => { $('mc').textContent = $('mt').value.length + ' / 140'; };
  provDraw(); setTimeout(provCentra, calm.matches ? 0 : 340);   /* v46.12: anche il puntino della nota resta dove l'hai messo */
  setTimeout(() => $('mt')?.focus(), 60);
  $('mf').onsubmit = ev => { ev.preventDefault(); if (needNick()) return;
    const t = $('mt').value.trim().replace(/\s+/g, ' '); if (t.length < 3) { $('mtErr').hidden = false; $('mt').focus(); return; }
    const m = { id: 'k' + Date.now(), t, ll: [+draft.at.lng.toFixed(5), +draft.at.lat.toFixed(5)], u: me(), at: Date.now(), up: 0, dn: 0, mine: true, my: 0 };
    if (cloud) { R.marks.push(m); cloud.nick(me()).then(() => cloud.addMark({ body: t, lat: m.ll[1], lon: m.ll[0] })).then(r => { m.id = r.id; return sync(); }, fail); }
    else { myMarks.push(m); store.set('marks', myMarks); }
    showCat('note');
    close(); toast('Nota lasciata. Ora è un puntino sulla mappa.'); setTimeout(() => openMark(m.id), 80);
  };
}

/* ---------- attacca un pin ---------- */
const STARTS = [['Adesso', () => Date.now()], ['Tra 1 ora', () => Date.now() + H], ['Stasera 21:00', () => Math.max(day(0, 21), Date.now())], ['Domani 18:00', () => day(1, 18)]];
const DURS = [['1 ora', H], ['3 ore', 3 * H], ['Fino a mezzanotte', -1], ['2 giorni', 48 * H]];
/* v46.14 · «Scegli tu»: draft.q = { o: giorni da oggi, h, m }. Un'ora già passata vale adesso */
const quandoTs = q => { const d = new Date(); d.setDate(d.getDate() + q.o); d.setHours(q.h, q.m, 0, 0); return +d; };
const quandoDice = q => { const t = quandoTs(q), d = new Date(t), g = q.o === 0 ? 'Oggi' : q.o === 1 ? 'Domani' : ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'][d.getDay()] + ' ' + d.getDate() + ' ' + ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'][d.getMonth()];
  return t < Date.now() - 60e3 ? g + ' alle ' + hm(t) + ' è già passato: parte adesso.' : g + ' alle ' + hm(t) + '.'; };
const quandoOk = q => !!q && Number.isInteger(q.o) && q.o >= 0 && q.o < 14 && Number.isInteger(q.h) && q.h >= 0 && q.h < 24 && [0, 15, 30, 45].includes(q.m);
const endOf = (s, d) => { if (d !== -1) return s + d; const m = new Date(s); m.setHours(23, 59, 0, 0); return Math.max(+m, s + H); };
/* v40 · scegliere il posto. Prima si partiva da tutto il Friuli e «Qui» attaccava anche da lì: un pin finiva nei campi a 9 km da Udine.
   Ora la mappa si avvicina da sola, la ricerca porta in un paese o in un posto, e da lontano non si attacca.
   La cartina arriva a zoom 14,5: è lì che le vie si leggono. */
const Z_QUI = 13, Z_VIE = 14.5, Z_PAESE = 13.6;
const inTavola = ll => ll[0] > 12.3 && ll[0] < 14 && ll[1] > 45.5 && ll[1] < 46.7;   /* gli stessi limiti che controlla il server */
/* «vicino a <comune>»: il comune col centro più vicino. Accanto a un posto che conosciamo (entro mezzo chilometro) vale il comune di quel posto:
   il castello di Miramare è a Trieste anche se il centro di un altro comune è più vicino */
const presso = ll => { let b = null, bd = 1e9; TW.forEach(t => { const d = dist([t[2], t[3]], ll); if (d < bd) { bd = d; b = t; } });
  let pp = null, pd = 0.5; PLACES.forEach(p => { if (!p.p || p.p === p.t) return; const d = dist(p.ll, ll); if (d < pd) { pd = d; pp = p; } });
  return pp && TW.some(t => t[0] === pp.p) ? 'vicino a ' + pp.p : b && bd < 25 ? 'vicino a ' + b[0] : ''; };
const sceglie = () => $('place').classList.contains('is-on');
{ const s = document.createElement('div'); s.className = 'place-sug'; s.id = 'placeS'; s.hidden = true; $('placeT').parentNode.appendChild(s); }
const placeDove = () => { const el = $('placeW'); if (el) el.textContent = map.getZoom() < 10.5 ? '' : presso(map.getCenter().toArray()); };
const placeSay = (t, warn) => { $('placeT').innerHTML = `<span>${esc(t)}</span><span class="place-w" id="placeW"></span>`; $('place').classList.toggle('is-warn', !!warn); placeDove(); };
const placeBase = () => mode === 'note' ? 'Sposta la mappa finché il puntino è dove hai visto la cosa.' : 'Sposta la mappa finché il pin è sul posto giusto.';
let sugT = 0, sugL = [], inVolo = 0, primaVista = null, placeN = 0;
const sugOff = () => { clearTimeout(sugT); sugL = []; $('placeS').hidden = true; $('placeS').innerHTML = ''; };
/* la casella di ricerca cambia mestiere finché si sceglie il posto, poi torna com'era */
const cercaPosto = on => { $('q').value = on ? '' : q; $('q').placeholder = on ? 'Cerca paese o posto' : 'Cerca evento o paese'; $('q').setAttribute('aria-label', on ? 'Cerca un paese o un posto dove mettere il pin' : 'Cerca evento o paese'); sugOff(); };
/* uno spostamento fatto dall'app: finché dura «Qui» aspetta, e da qui la mappa non si rimette più da sola su tutto il Friuli */
const volo = (ll, z) => { mossa = true; inVolo = Date.now(); map.easeTo({ ...(ll ? { center: ll } : {}), zoom: z, duration: calm.matches ? 0 : 750 }); };
map.on('moveend', () => { inVolo = 0; if (sceglie()) placeDove(); });
const doveTrova = raw => { const k = wordsOf(raw).filter(w => !STOP.has(w)).join(' '); if (k.length < 2) return [];
  const a = [], b = []; TKEY.forEach((x, i) => { if (x === k) a.unshift(i); else if (x.startsWith(k)) a.push(i); else if ((' ' + x).includes(' ' + k)) b.push(i); });
  const paesi = a.concat(b).slice(0, 5).map(i => ({ n: TW[i][0], s: TW[i][1], ll: [TW[i][2], TW[i][3]], z: Z_PAESE, pieno: TKEY[i] === k }));
  if (k.length < 3) return paesi;
  const toks = k.split(' '), ha = t => { const v = nrm(t); return toks.every(w => v.includes(w)); }, visti = new Set(), posti = [];
  PLACES.forEach(p => { if (posti.length < 3 && ha(p.t)) { visti.add(nrm(p.t)); posti.push({ n: p.t, s: p.p && p.p !== p.t ? p.p : '', ll: p.ll, z: Z_VIE }); } });
  /* anche i posti dove c'è un evento vero: teatri, piazze, locali */
  all().forEach(e => { if (posti.length < 5 && isFinite(e.e) && !e.user && e.p && !visti.has(nrm(e.p)) && ha(e.p)) { visti.add(nrm(e.p)); posti.push({ n: e.p, s: (presso(e.ll) || '').replace('vicino a ', ''), ll: e.ll, z: Z_VIE }); } });
  return paesi.concat(posti).slice(0, 6); };
const doveVai = h => { clearTimeout(sugT); volo(h.ll, h.z); placeSay(placeBase()); if (!wide.matches) $('q').blur(); };
const doveCerca = raw => { clearTimeout(sugT); sugL = doveTrova(raw); const box = $('placeS'), vuoto = raw.trim().length < 2;
  box.hidden = vuoto; box.innerHTML = vuoto ? '' : sugL.length ? sugL.map((h, i) => `<button type="button" data-i="${i}"><b>${esc(h.n)}</b>${h.s ? `<small>${esc(h.s)}</small>` : ''}</button>`).join('') : '<span class="sf-small">Non trovo un paese o un posto che si chiami così.</span>';
  /* un nome scritto per intero, o che può essere uno solo, porta lì senza altri tocchi */
  if (sugL.length && (sugL.length === 1 || sugL[0].pieno)) sugT = setTimeout(() => { if (sceglie()) doveVai(sugL[0]); }, 650); };
const doveInvio = () => { if (sugL.length) doveVai(sugL[0]); };
$('placeS').onclick = ev => { const b = ev.target.closest('button'); if (b && sugL[+b.dataset.i]) doveVai(sugL[+b.dataset.i]); };
/* la posizione del telefono si usa solo se il permesso c'è già: qui non lo si chiede mai */
const posOra = async () => { try { const p = await navigator.permissions.query({ name: 'geolocation' }); if (p.state !== 'granted') return null;
    return await new Promise(r => navigator.geolocation.getCurrentPosition(x => r([x.coords.longitude, x.coords.latitude]), () => r(null), { timeout: 3000, maximumAge: 120000 })); } catch (err) { return null; } };
/* entrando nella scelta: vicino si resta dove si è; a mezza distanza la persona ha già mirato e ci si avvicina sul centro;
   da lontano il centro non dice niente, e si va dove sta la persona (se il telefono lo sa già) o da dove parte */
const avvicina = async () => { const z = map.getZoom(), n = ++placeN; if (z >= 13.5) return;
  primaVista = { c: map.getCenter().toArray(), z, mossa };
  const vai = (ll, testo) => { if (n !== placeN || !sceglie()) return; volo(ll, Z_VIE); if (testo) placeSay(testo); };
  if (z >= 10.5) return vai(null);
  mossa = true; inVolo = Date.now();   /* mentre si aspetta la posizione «Qui» sta fermo: sta per arrivare lo spostamento */
  const ora = qui ? qui.ll : await Promise.race([posOra(), new Promise(r => setTimeout(() => r(null), 1500))]), cerca = ' Sposta la mappa o cerca un paese ' + (wide.matches ? 'nella ricerca.' : 'qui sopra.');
  if (ora && inTavola(ora)) return vai(ora, 'Ti ho portato dove sei adesso.' + cerca);
  vai(home ? home.ll : TOWNS.ME, 'Ti ho portato a ' + (home ? home.n : 'Udine centro') + '.' + cerca); };
const placing = on => { const was = sceglie(); if (on && !was) hOpen(null); else if (!on && was && !$('sheetWrap').firstElementChild) hClose();
  $('app').classList.toggle('is-placing', on); $('place').classList.toggle('is-on', on); $('place').classList.toggle('is-note', on && mode === 'note'); $('dock').hidden = on;
  placeSay(placeBase()); if (on !== was) cercaPosto(on);
  /* scelta annullata: se la mappa l'avevamo avvicinata noi, torna dov'era */
  if (!on) { placeN++; if (was && primaVista) { const v = primaVista; map.easeTo({ center: v.c, zoom: v.z, duration: calm.matches ? 0 : 500 }); mossa = v.mossa; } primaVista = null; } };
const addMenu = on => { $('dock').classList.toggle('menu-open', on); $('addMenu').hidden = !on; $('add').setAttribute('aria-expanded', on); $('add').classList.toggle('is-open', on); };
const startPlace = m => { mode = m; addMenu(false); closeMark(); selected = null; sheet(''); line(null); if (view !== 'map' && !wide.matches) setView('map'); render(); placing(true); avvicina(); };
$('addMenu').onclick = ev => { const b = ev.target.closest('button'); if (b) startPlace(b.dataset.m); };
$('add').onclick = ev => { ev.stopPropagation(); addMenu($('addMenu').hidden); };
$('placeNo').onclick = () => placing(false);
/* la via la dice Nominatim, il servizio gratuito di OpenStreetMap: una richiesta sola per pin, quando il punto è scelto, mai mentre si scrive.
   Se non risponde entro 5 secondi il modulo va avanti lo stesso con «vicino a <comune>». Solo sul sito aperto a tutta pagina.
   Regole d'uso: https://operations.osmfoundation.org/policies/nominatim/ (al massimo una richiesta al secondo, uso moderato, citare OpenStreetMap).
   Si spegne mettendo window.SF_VIA = false (si può fare in config.js) */
let viaAt = 0; const viaMem = new Map();
const viaDi = async ll => { const k = ll[1].toFixed(4) + ',' + ll[0].toFixed(4); if (viaMem.has(k)) return viaMem.get(k);
  let top = false; try { top = window.top === window.self; } catch (err) {}
  if (window.SF_VIA === false || !top || !location.protocol.startsWith('http') || Date.now() - viaAt < 1500) return null; viaAt = Date.now();
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 5000);
  try { const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&addressdetails=1&accept-language=it&lat=' + ll[1].toFixed(5) + '&lon=' + ll[0].toFixed(5), { signal: ac.signal });
    if (!r.ok) return null; const j = await r.json(), a = j && j.address; if (!a || typeof a !== 'object') return null;
    const S = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 56) : '', strada = S(a.road || a.pedestrian || a.square || a.footway || a.path || a.cycleway), paese = S(a.city || a.town || a.village || a.municipality || a.hamlet);
    const v = strada ? strada + (paese ? ', ' + paese : '') : ''; if (v) viaMem.set(k, v); return v || null;
  } catch (err) { return null; } finally { clearTimeout(t); } };
$('placeOk').onclick = () => {
  if (inVolo && Date.now() - inVolo < 1600) return;   /* la mappa si sta ancora avvicinando */
  const r = map.getContainer().getBoundingClientRect(), cosa = mode === 'note' ? 'puntino' : 'pin', c = map.unproject([r.width / 2, r.height / 2]);
  /* da lontano non si attacca: si avvisa, ci si avvicina e serve un secondo «Qui» */
  if (map.getZoom() < Z_QUI) { volo(null, Z_VIE); return placeSay('Da così lontano non capisco dove. Ti ho avvicinato: metti il ' + cosa + ' sul punto giusto e premi di nuovo Qui.', true); }
  if (!inTavola([c.lng, c.lat])) return placeSay('Qui siamo fuori dal Friuli Venezia Giulia: riporta il ' + cosa + ' dentro la regione.', true);
  draft.at = c; primaVista = null; placeN++;
  $('place').classList.remove('is-on', 'is-warn'); $('app').classList.remove('is-placing'); cercaPosto(false);
  if (mode === 'note') return markForm();
  pinForm();
};
/* v46.12 · pin provvisorio: sta sul punto scelto finché il modulo è aperto, col simbolo e il titolo di quello che si sta scrivendo */
let prov = null;
const provVia = () => { if (prov) { prov.remove(); prov = null; } };
const provDraw = () => { const nota = !!$('mt'); if (!draft.at || !($('nt') || nota)) return provVia();
  if (!prov) { const el = document.createElement('div'); el.className = 'prov-mk' + (nota ? ' is-nota' : ''); el.setAttribute('aria-hidden', 'true'); prov = new maplibregl.Marker(nota ? { element: el, anchor: 'center' } : { element: el, anchor: 'bottom', offset: [0, -8] }).setLngLat([draft.at.lng, draft.at.lat]).addTo(map); el.style.zIndex = 12; }
  else prov.setLngLat([draft.at.lng, draft.at.lat]);
  if (nota) { if (!prov.getElement().firstChild) prov.getElement().innerHTML = '<div class="prov-in"><span class="dot l1"></span></div>'; return; }   /* la nota: il suo puntino, già lì */
  const tp = tipoDi(draft.cat, draft.tipo), t = $('nt').value.trim() || (tp ? tp[0] : ''), e = { id: 'prov', c: 'utenti', k: draft.cat, user: 'tu', t: t || '', h: tp ? '#' + tp[2] : '' };
  const k = draft.cat + '|' + symKey(e), el = prov.getElement(), cambia = el.dataset.k && el.dataset.k !== k; el.dataset.k = k;
  el.innerHTML = `<div class="prov-in${cambia ? ' is-cambia' : ''}"><div class="sf-pin c-utenti is-user is-prov t0" style="--size-pin:46px;font-size:25px"><span class="pin-k c-${draft.cat}"></span>${sym(e)}<span class="pin-h pin-t">${esc(t || 'il tuo pin')}</span></div></div>`; };
/* su telefono il punto va al centro della striscia di mappa rimasta sopra il modulo; su PC si sposta solo se il modulo lo copre */
const provCentra = () => { const sh = document.querySelector('.sf-sheet'); if (!sh || !draft.at || !($('nt') || $('mt'))) return;
  const mr = map.getContainer().getBoundingClientRect(), tb = document.querySelector('.top')?.getBoundingClientRect(), sr = sh.getBoundingClientRect();
  if (wide.matches) { const p = map.project([draft.at.lng, draft.at.lat]), x = p.x + mr.left, y = p.y + mr.top, sotto = x > sr.left - 40 && x < sr.right + 40 && y > sr.top - 90; if (!sotto && p.x > 60 && p.y > 110 && p.x < mr.width - 60 && p.y < mr.height - 40) return;
    const libero = (sr.right + mr.right) / 2;   /* il centro della mappa rimasta libera a destra del modulo */
    return map.easeTo({ center: [draft.at.lng, draft.at.lat], offset: [sotto && sr.right < mr.right - 200 ? libero - (mr.left + mr.width / 2) : 0, 30], duration: calm.matches ? 0 : 350 }); }
  const su = Math.max(mr.top, tb ? tb.bottom : 0), cy = (su + sr.top) / 2 + 26;   /* il foglietto sta sopra il punto: il punto va un po' sotto il centro */
  map.easeTo({ center: [draft.at.lng, draft.at.lat], offset: [0, cy - (mr.top + mr.height / 2)], duration: calm.matches ? 0 : 350 }); };
/* pre: i campi salvati prima di partire per Google ({ t, np, na, nh, nx, more }); il punto e le scelte stanno già in draft */
function pinForm(pre) {
  const chips = Object.entries(CATS).filter(([k]) => k !== 'utenti');
  full = true;
  /* v40 · l'indirizzo si scrive da solo: subito «vicino a <comune>», poi la via se arriva. Chi scrive a mano vince sempre */
  const at = [+draft.at.lng.toFixed(5), +draft.at.lat.toFixed(5)]; draft.via = presso(at); draft.viaMia = false;
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
  <form class="sf-form" id="f" novalidate>
    <h2 class="sf-title">Attacca un pin</h2>
    <p class="prov-dice"><i class="ti ti-arrow-up" aria-hidden="true"></i>Lo vedi già sulla mappa: cambia mentre scrivi, resta lì quando attacchi.</p>
    <div class="dove" id="dove"><i class="ti ti-map-pin" aria-hidden="true"></i><span id="doveT">${esc(draft.via)}</span><button type="button" class="dove-fix" id="doveFix" aria-expanded="false" aria-controls="doveIn">Correggi</button></div>
    <div class="dove-in" id="doveIn" hidden>
      <label class="sf-field"><span>Nome del posto, se ce l’ha</span><input class="sf-input" id="np" maxlength="60" placeholder="Es. Parco Moretti"></label>
      <label class="sf-field"><span>Via</span><input class="sf-input" id="na" maxlength="80" placeholder="Es. via Mentana, Udine" value="${esc(draft.via)}"><span class="sf-help" id="naHelp">Il punto sulla mappa l’hai già scelto: qui scrivi come si chiama.</span></label>
    </div>
    <label class="sf-field"><span>Cosa succede?</span><input class="sf-input" id="nt" maxlength="40" placeholder="Es. calcetto, ci manca uno"><span class="sf-err" id="ntErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scrivi un titolo, o scegli un tipo qui sotto.</span></label>
    <div class="sf-field"><div class="sf-filters" id="nc" role="group" aria-label="Che cos’è">${chips.map(([k, c]) => `<button type="button" class="sf-chip c-${k} ${k === draft.cat ? 'is-on' : ''}" data-c="${k}">${csym(k)}${k === 'poi' ? 'Posto' : c.n}</button>`).join('')}</div>
      <div class="tipi" id="ntp" role="group" aria-label="Che tipo, se vuoi"></div></div>
    <div class="sf-field"><span>Quando?</span><div class="durs" id="ns">${STARTS.map(([n], i) => `<button type="button" data-i="${i}" class="${i === draft.start ? 'is-on' : ''}">${n}</button>`).join('')}<button type="button" data-i="-1" id="nsTu" class="${draft.start === -1 ? 'is-on' : ''}" aria-expanded="${draft.start === -1}" aria-controls="nq"><i class="ti ti-clock" aria-hidden="true"></i>Scegli tu</button></div>
      <div class="quando" id="nq" ${draft.start === -1 ? '' : 'hidden'}>
        <div class="quando__g" id="nqG" role="group" aria-label="Che giorno">${Array.from({ length: 14 }, (x, o) => { const d = new Date(); d.setDate(d.getDate() + o); return `<button type="button" data-o="${o}"><small>${o === 0 ? 'oggi' : GG[d.getDay()].toLowerCase()}</small><b>${d.getDate()}</b></button>`; }).join('')}</div>
        <div class="quando__o"><span class="quando__l">alle</span><div class="quando__g quando__hh" id="nqH" role="group" aria-label="A che ora">${Array.from({ length: 24 }, (x, h) => `<button type="button" data-h="${h}" aria-label="Ore ${h}"><b>${String(h).padStart(2, '0')}</b></button>`).join('')}</div></div>
        <div class="quando__o quando__o2" role="group" aria-label="Minuti"><span class="quando__m" id="nqM">${[0, 15, 30, 45].map(m => `<button type="button" data-m="${m}">:${String(m).padStart(2, '0')}</button>`).join('')}</span></div>
        <p class="quando__d" id="nqD" aria-live="polite"></p>
      </div></div>
    ${cloud && !cloud.addPhoto ? '' : conGoogle() && !dentro() ? `<div class="sf-field"><span>Foto</span><div class="phlock-w" id="phW"><button type="button" class="phlock" id="phEntra"><span class="phlock__i" aria-hidden="true"><i class="ti ti-camera"></i><i class="ti ti-lock"></i></span><span class="phlock__t"><b>Aggiungi una foto</b><small>Si sblocca entrando con Google: tocca qui, ci vuole un attimo. Quello che hai scritto resta.</small></span><i class="ti ti-chevron-right phlock__go" aria-hidden="true"></i></button><div class="gbox" id="phG" hidden></div></div></div>` : `<div class="sf-field"><span>Foto, se vuoi</span><div class="phbox" id="phBox"></div><span class="sf-help">Si vede sul pin, in elenco e nella scheda${cloud ? ', a tutti' : ''}.</span></div>`}
    <button class="sf-btn sf-btn--primary sf-btn--block" type="submit"><i class="ti ti-pin" aria-hidden="true"></i>Attacca sulla mappa</button>
    <details class="more" id="nmore"><summary><i class="ti ti-plus" aria-hidden="true"></i><span>Altro, se vuoi: durata, hashtag, due righe in più</span><small id="nsum"></small></summary>
      <div class="sf-field"><span>Quanto resta attaccato</span><div class="durs" id="nd">${DURS.map(([n, d]) => `<button type="button" data-d="${d}" class="${d === draft.dur ? 'is-on' : ''}">${n}</button>`).join('')}</div><span class="sf-help">Alla scadenza il pin si stacca da solo.</span></div>
      <label class="sf-field"><span>Hashtag</span><input class="sf-input" id="nh" maxlength="20" placeholder="Es. acustico" autocapitalize="none"></label>
      <label class="sf-field"><span>Dettagli</span><textarea class="sf-input" id="nx" maxlength="200" placeholder="Due righe in più"></textarea></label>
      <button class="sf-btn sf-btn--primary sf-btn--block" type="submit"><i class="ti ti-pin" aria-hidden="true"></i>Attacca sulla mappa</button>
    </details>
  </form>`);
  const pick = (box, key, read) => { $(box).onclick = ev => { const b = ev.target.closest('button'); if (!b) return; draft[key] = read(b); [...$(box).children].forEach(x => x.classList.toggle('is-on', x === b)); }; };
  pick('nc', 'cat', b => b.dataset.c); pick('ns', 'start', b => +b.dataset.i); pick('nd', 'dur', b => +b.dataset.d);
  /* v46.14 · i tipi della categoria scelta: si aprono sotto, uno solo acceso, un secondo tocco lo spegne */
  if (!tipoDi(draft.cat, draft.tipo)) draft.tipo = null;
  const tipiDraw = () => { const a = TIPI[draft.cat] || []; $('ntp').hidden = !a.length; $('ntp').className = 'tipi c-' + draft.cat;
    $('ntp').innerHTML = a.length ? `<span class="tipi__l">che tipo? <small>se vuoi</small></span>` + a.map(([n, d, h]) => `<button type="button" data-t="${h}" class="${h === draft.tipo ? 'is-on' : ''}" aria-pressed="${h === draft.tipo}">${ART[d] || ART.nota}<b>${n}</b></button>`).join('') : '';
    const t = tipoDi(draft.cat, draft.tipo); $('nt').placeholder = t ? 'Se vuoi, dagli un nome' : 'Es. calcetto, ci manca uno'; };
  tipiDraw();
  $('nc').addEventListener('click', ev => { if (!ev.target.closest('button')) return; if (!tipoDi(draft.cat, draft.tipo)) draft.tipo = null; tipiDraw(); });
  $('ntp').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; draft.tipo = draft.tipo === b.dataset.t ? null : b.dataset.t; tipiDraw(); $('nt').classList.remove('is-error'); $('ntErr').hidden = true; provDraw(); };
  /* v46.14 · «Scegli tu»: giorno e ora a tocchi */
  if (!quandoOk(draft.q)) draft.q = null;
  const qDraw = () => { const on = draft.start === -1; $('nq').hidden = !on; $('nsTu').setAttribute('aria-expanded', on); if (!on) return;
    if (!draft.q) { const d = new Date(Date.now() + H); draft.q = { o: 0, h: d.getHours(), m: 0 }; if (d.getDate() !== new Date().getDate()) draft.q.o = 1; }
    [...$('nqG').children].forEach(b => { const si = +b.dataset.o === draft.q.o; b.classList.toggle('is-on', si); b.setAttribute('aria-pressed', si); });
    [...$('nqM').children].forEach(b => { const si = +b.dataset.m === draft.q.m; b.classList.toggle('is-on', si); b.setAttribute('aria-pressed', si); });
    [...$('nqH').children].forEach(b => { const si = +b.dataset.h === draft.q.h; b.classList.toggle('is-on', si); b.setAttribute('aria-pressed', si); });
    $('nqD').textContent = quandoDice(draft.q); };
  /* le strisce scorrono fino al giorno e all'ora scelti, senza muovere la scheda */
  const qVista = () => ['nqG', 'nqH'].forEach(id => { const box = $(id), b = box.querySelector('.is-on'); if (b) box.scrollLeft = b.offsetLeft - box.offsetLeft - box.clientWidth / 2 + b.offsetWidth / 2; });
  qDraw(); qVista();
  $('ns').addEventListener('click', ev => { if (!ev.target.closest('button')) return; qDraw(); qVista(); if (draft.start === -1) $('nq').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); });
  $('nq').onclick = ev => { const b = ev.target.closest('button'); if (!b || !draft.q) return;
    if (b.dataset.o) draft.q.o = +b.dataset.o; else if (b.dataset.m) draft.q.m = +b.dataset.m; else if (b.dataset.h) draft.q.h = +b.dataset.h; qDraw(); };
  const sum = () => { $('nsum').textContent = 'Così com’è resta attaccato ' + (DURS.find(x => x[1] === draft.dur) || DURS[1])[0].toLowerCase() + '.'; }; sum(); $('nd').addEventListener('click', sum);
  setTimeout(() => $('nt')?.focus({ preventScroll: true }), 60);
  const doveDraw = () => { const n = $('np').value.trim(), v = $('na').value.trim(); $('doveT').textContent = [n, v].filter(Boolean).join(' · ') || 'Punto sulla mappa'; };
  $('doveFix').onclick = () => { const on = $('doveIn').hidden; $('doveIn').hidden = !on; $('doveFix').setAttribute('aria-expanded', on); $('doveFix').textContent = on ? 'Fatto' : 'Correggi'; if (on) $('np').focus(); };
  $('np').oninput = doveDraw; $('na').oninput = () => { draft.viaMia = true; doveDraw(); }; doveDraw();
  if (!pre) viaDi(at).then(v => { if (!v || draft.viaMia || !$('na') || draft.at.lng.toFixed(5) != at[0]) return; draft.via = v; $('na').value = v; $('naHelp').textContent = 'La via l’ho letta da OpenStreetMap: correggila se non è quella giusta.'; doveDraw(); });
  $('nt').oninput = () => { $('nt').classList.remove('is-error'); $('ntErr').hidden = true; };
  provDraw(); $('nc').addEventListener('click', provDraw); $('nt').addEventListener('input', provDraw); setTimeout(provCentra, calm.matches ? 0 : 340);   /* v46.12 */
  /* foto: scattata o scelta, ridotta a 900 px sul dispositivo prima di salvarla */
  draft.ph = null;
  const phDraw = () => { const box = $('phBox'); if (!box) return;
    box.innerHTML = draft.ph ? `<figure class="shot is-draft"><span class="sf-card__tape" aria-hidden="true"></span><img src="${draft.ph}" alt="La foto che hai scelto"><button type="button" class="sf-btn sf-btn--ghost" id="phX"><i class="ti ti-x" aria-hidden="true"></i>Togli la foto</button></figure>`
      : matchMedia('(hover: hover) and (pointer: fine)').matches ? `<label class="sf-btn ph-b"><i class="ti ti-photo" aria-hidden="true"></i>Scegli una foto<input type="file" accept="image/*" data-ph></label>`
      : `<label class="sf-btn ph-b"><i class="ti ti-camera" aria-hidden="true"></i>Scatta<input type="file" accept="image/*" capture="environment" data-ph></label><label class="sf-btn ph-b"><i class="ti ti-photo" aria-hidden="true"></i>Scegli dalla galleria<input type="file" accept="image/*" data-ph></label>`;
    if ($('phX')) $('phX').onclick = () => { draft.ph = null; phDraw(); };
    box.querySelectorAll('[data-ph]').forEach(inp => { inp.onchange = () => { const f = inp.files?.[0]; if (!f) return;
      if (!/^image\//.test(f.type)) return toast('Scegli una foto.');
      const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => { const shot = (side, q) => { const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
          cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', q); };
        try { draft.ph = null; for (const [side, q] of [[900, 0.72], [900, 0.55], [720, 0.55], [600, 0.5]]) { const d = shot(side, q); if (!draft.ph || d.length < draft.ph.length) draft.ph = d; if (d.length * 0.75 < 480e3) break; } } catch { draft.ph = null; toast('Non riesco a leggere questa foto.'); }
        URL.revokeObjectURL(u); phDraw(); };
      im.onerror = () => { URL.revokeObjectURL(u); toast('Non riesco a leggere questa foto.'); };
      im.src = u; }; }); };
  phDraw();
  const bozzaOra = () => ({ cat: draft.cat, tipo: draft.tipo || null, q: draft.start === -1 ? draft.q : null, start: draft.start, dur: draft.dur, at: [draft.at.lng, draft.at.lat], t: $('nt').value, np: $('np').value, na: $('na').value, nh: $('nh').value, nx: $('nx').value, more: true });
  pinForm.bozza = bozzaOra;
  if ($('phEntra')) $('phEntra').onclick = () => { const W = $('phW'), g = $('phG');
    if (W.classList.contains('is-g')) { if (g && !g.hidden && !g.classList.contains('is-wait')) { g.classList.remove('is-qui'); void g.offsetWidth; g.classList.add('is-qui'); } return; }
    const vecchio = () => { W.classList.remove('is-g'); entra({ bozza: bozzaOra() }); };
    if (!gmonta(g, null, { bozza: bozzaOra() }, vecchio)) return vecchio();
    W.classList.add('is-g'); $('phEntra').querySelector('small').textContent = 'Si sblocca entrando con Google. Quello che hai scritto resta.'; g.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  $('x').onclick = close;
  $('f').onsubmit = ev => { ev.preventDefault(); if (needNick()) return;
    const tp = tipoDi(draft.cat, draft.tipo), t = $('nt').value.trim() || (tp ? tp[0] : ''); if (!t) { $('nt').classList.add('is-error'); $('ntErr').hidden = false; $('nt').focus(); return; }
    const s = draft.start === -1 && draft.q ? Math.max(quandoTs(draft.q), Date.now()) : STARTS[draft.start === -1 ? 0 : draft.start][1]();
    const via = $('na').value.trim().slice(0, 80), nome = $('np').value.trim();
    const e = { id: 'm' + Date.now(), c: 'utenti', k: draft.cat, user: 'tu', mine: true, t, s, e: endOf(s, draft.dur), p: (nome || via || 'Punto sulla mappa').slice(0, 80), a: nome ? via : '',
      tag: draft.cat === 'poi' ? 'Posto' : CATS[draft.cat].n, ll: [+draft.at.lng.toFixed(5), +draft.at.lat.toFixed(5)], d: $('nx').value.trim() || 'Segnalato da @' + me() + '.', g: 0, h: slug($('nh').value) ? '#' + slug($('nh').value) : tp ? '#' + tp[2] : '', ...(draft.ph ? { ph: draft.ph } : {}) };
    if (cloud) { R.pins.push(e);
      const rowC = { tag: e.h || null, kind: draft.cat, title: t, descr: $('nx')?.value.trim() || e.d, place: e.p, address: e.a || null, lat: e.ll[1], lon: e.ll[0], starts_at: new Date(e.s).toISOString(), ends_at: new Date(isFinite(e.e) ? e.e : e.s + 7 * 24 * H).toISOString() }, shot = draft.ph;
      /* la foto sale per prima: se non ci riesce il pin si attacca lo stesso, senza foto, e lo diciamo */
      cloud.nick(me()).then(() => shot && cloud.addPhoto ? cloud.addPhoto(shot).catch(err => { console.warn(err); delete e.ph; toast('Pin attaccato senza foto: non sono riuscito a caricarla.'); return null; }) : null)
        .then(path => cloud.addPin(path ? { ...rowC, photo: path } : rowC))
        .then(r => { e.id = r.id; if (selected && String(selected).startsWith('m')) selected = r.id; return sync(); }, fail);
    } else { mine.push(e); store.set('pins', mine);
      /* se la memoria del dispositivo è piena la foto non entra: il pin resta, senza foto */
      if (e.ph && !store.get('pins', []).some(x => x.id === e.id)) { delete e.ph; store.set('pins', mine); toast('Memoria piena: pin attaccato senza foto.'); } }
    showCat('utenti');
    if (!(e.s < range()[1] && e.e > range()[0])) { const o = dayOff(e.s) - (new Date(e.s).getHours() < 6 ? 1 : 0); when = o >= 7 ? 'later' : Math.max(0, o); drawDays(); }
    draft.tipo = null; draft.q = null; if (draft.start === -1) draft.start = 0;   /* il prossimo pin riparte pulito */
    fatto(e);
  };
  if (pre) { const S = v => typeof v === 'string' ? v : ''; $('nt').value = S(pre.t).slice(0, 40); $('np').value = S(pre.np).slice(0, 60); $('nh').value = S(pre.nh).slice(0, 20); $('nx').value = S(pre.nx).slice(0, 200);
    if (S(pre.na)) { $('na').value = S(pre.na).slice(0, 80); draft.viaMia = true; } if (pre.more) $('nmore').open = true; doveDraw(); }
}

/* ---------- disegno ---------- */
function render() {
  const v = visible();
  drawPins(v); drawMarks(); drawPanel(); drawRail(); drawTabs(); casa(); riordinaTutto();   /* v37: in fondo, quando la striscia in basso ha preso il suo posto */
  const n = v.filter(e => isFinite(e.e)).length, live = v.filter(isLive).length;
  $('count').innerHTML = only === 'poi' ? `${v.filter(isPlace).length} posti e leggende` : only === 'note' ? (k => k === 1 ? '1 nota' : k + ' note')(allMarks().filter(m => mscore(m) > GONE).length) : `<span class="count__n">${n ? n + (n === 1 ? ' evento' : ' eventi') : 'nessun evento'}</span>${liveKo ? koChip() : live ? `<span class="count__l"> · <span class="sf-dot" aria-hidden="true"></span> ${live} live</span>` : ''}`;
  $('count').classList.toggle('is-ko', liveKo && only !== 'poi' && only !== 'note');   /* v44.1 · sugli schermi stretti il cartellino «riprova» prende il posto del numero */
}
/* ---------- intro ---------- */
{
  const el = $('intro'), seen = store.get('intro', false);
  const out = () => { if (el.hidden || el.classList.contains('is-out')) return; store.set('intro', true); el.classList.add('is-out'); const via = () => { el.hidden = true; }; if (calm.matches) return via();
    el.addEventListener('transitionend', ev => { if (ev.target === el && ev.propertyName === 'transform') via(); }); setTimeout(via, 1100); };   /* v46.10 · la tendina sale fino in cima; il timer è solo di riserva */
  if (boot.view || boot.q) el.hidden = true;           // ricaricata a caldo: niente intro
  else if (seen && Date.now() - store.get('visto', 0) < 30 * 60000) el.hidden = true;   /* v43 · tornata da poco (dalla mappa di Google, da un messaggio): niente apertura */
  else if (seen) { el.classList.add('is-short'); setTimeout(out, calm.matches ? 700 : 1750); }
  { const visto = () => { if (!document.hidden) store.set('visto', Date.now()); }; visto(); setInterval(visto, 60000); document.addEventListener('visibilitychange', visto); addEventListener('pagehide', () => store.set('visto', Date.now())); }
  $('introGo').onclick = out;
  /* v46.9 · si salta subito: «salta» in vista dal primo istante, Invio, Spazio o Esc */
  if (!el.hidden && !seen) { el.insertAdjacentHTML('beforeend', '<button type="button" class="intro-salta" id="introSalta">salta<i class="ti ti-chevron-right" aria-hidden="true"></i></button>'); $('introSalta').onclick = out; }
  el.onclick = out;   /* v46.10 · un tocco o un clic in qualsiasi punto entra; «entra nella mappa» e «salta» restano */
  addEventListener('keydown', ev => { if (el.hidden || ev.metaKey || ev.ctrlKey || ev.altKey) return; if (ev.key === 'Escape') return out();
    if ((ev.key === 'Enter' || ev.key === ' ') && !(ev.target.closest && ev.target.closest('button'))) { ev.preventDefault(); out(); } });
}
addEventListener('keydown', ev => { if (ev.key !== 'Escape' || !$('intro').hidden) return; if ($('place').classList.contains('is-on')) placing(false); else if ($('sheetWrap').firstElementChild) close(); else closeMark(); });
/* v44.1 · stato del file del mattino: serve già al primo disegno */
let liveKo = false, liveBusy = null, liveVoce = '', koGiri = 0, linkAttesa = null;
const koChip = () => `<button class="count__ko${liveBusy ? ' is-busy' : ''}" id="liveKo" type="button" aria-label="Mancano degli eventi: riprova a caricarli"><i class="ti ti-refresh" aria-hidden="true"></i><span class="count__kx">ne mancano: </span><span class="count__kw">riprova</span></button>`;
const koBox = () => liveKo && only !== 'poi' && only !== 'note' ? `<div class="liveko${liveBusy ? ' is-busy' : ''}" id="liveKoBox" role="status"><i class="ti ti-alert-triangle liveko__i" aria-hidden="true"></i><span class="liveko__t"><b>Mancano degli eventi</b><small>Quelli raccolti stamattina non sono arrivati: la rete ha inciampato. Per ora ne vedi solo una parte.</small></span><button class="sf-btn liveko__b" id="liveKoB" type="button"><i class="ti ti-refresh" aria-hidden="true"></i>Riprova</button></div>` : '';
drawDays(); render();
/* eventi del mattino: sul sito vero un file eventi.json viene riscritto ogni giorno. Se manca o è rotto si resta con data.js.
   Entra solo una riga completa, in regione, con la sua fonte https. Un doppione è la stessa pagina con l'inizio a meno di 12 ore:
   più date dello stesso spettacolo hanno spesso una pagina sola e devono entrare tutte. */
function addLive(rows) {
  if (!Array.isArray(rows)) return 0;
  const ids = new Set(EVENTS.map(e => e.id)), seen = EVENTS.filter(e => e.src1 && e.src1.u).map(e => [e.src1.u, e.s]), dup = (u, s) => seen.some(([a, b]) => a === u && Math.abs(b - s) < 12 * H), S = v => typeof v === 'string' ? v.trim().slice(0, 600) : '';
  let n = 0;
  rows.slice(0, 600).forEach(r => {
    if (!r || typeof r !== 'object' || !S(r.id) || ids.has(r.id) || r.c === 'poi' || !Object.prototype.hasOwnProperty.call(CATS, r.c) || !S(r.t) || !Number.isFinite(r.s) || !Number.isFinite(r.e) || r.e <= r.s) return;
    if (!Array.isArray(r.ll) || !(r.ll[0] > 12.2 && r.ll[0] < 14 && r.ll[1] > 45.5 && r.ll[1] < 46.75)) return;
    const u = r.src1 && S(r.src1.u); if (!u || !/^https:\/\//.test(u) || dup(u, r.s) || !S(r.a || r.p)) return;
    const pr = Array.isArray(r.price) && (r.price[0] === 'f' || r.price[0] === 'p') ? [r.price[0], S(r.price[1]) || null] : undefined;
    EVENTS.push({ id: S(r.id), c: r.c, t: S(r.t).slice(0, 140), s: r.s, e: r.e, p: S(r.p) || S(r.a), a: S(r.a) || S(r.p), ll: [+r.ll[0], +r.ll[1]], d: S(r.d), g: 0, tag: S(r.tag).slice(0, 40) || CATS[r.c].n,
      f: r.f === 't' || r.f === 'o' ? r.f : undefined, demo: false, price: pr, kids: r.kids === true, sagra: r.sagra === true || undefined, eta: typeof r.eta === 'number' && r.eta >= 0 && r.eta < 100 ? r.eta : S(r.eta).slice(0, 24) || undefined, src1: { n: S(r.src1.n).slice(0, 60) || 'fonte', u }, own: true });
    ids.add(r.id); seen.push([u, r.s]); n++;
  });
  return n;
}
/* v44.1 · il file del mattino si chiede tre volte (dal secondo tentativo saltando la memoria del browser, ogni volta al massimo
   8 secondi). Se non arriva lo si dice: un cartellino accanto al conto e un riquadro in cima all'elenco, tutti e due con «Riprova».
   Poi si riprova da soli quando torna la rete, quando si torna sulla pagina e tre volte a distanza. */
const liveGet = n => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 8000);
  return fetch('eventi.json', { cache: n ? 'reload' : 'no-cache', signal: ac.signal }).then(r => r.ok ? r.json() : Promise.reject(new Error('eventi ' + r.status)))
    .then(rows => Array.isArray(rows) ? rows : Promise.reject(new Error('eventi rotti'))).finally(() => clearTimeout(t)); };
const liveTry = n => liveGet(n).catch(err => n < 2 ? new Promise(r => setTimeout(r, n ? 4000 : 1500)).then(() => liveTry(n + 1)) : Promise.reject(err));
const liveDraw = () => { if (!document.activeElement?.matches?.('input,textarea')) render(); };
function liveLoad(come) {   /* come: 'auto' all'apertura, 'mano' dal pulsante, 'zitto' quando si riprova da soli */
  if (liveBusy) { if (come === 'mano') liveVoce = 'mano'; return liveBusy; }
  liveVoce = come;
  liveBusy = liveTry(come === 'auto' ? 0 : 1).then(rows => { const era = liveKo, v = liveVoce, n = addLive(rows); liveBusy = null; liveKo = false;
    if (n && hasSagre() !== sagreOn) drawCats(); if (n || era) liveDraw();
    if (v !== 'auto') toast(n ? 'Eccoli: gli eventi sono arrivati.' : 'Fatto. Non c’era altro da aggiungere.');
    if (linkAttesa) { const g = linkAttesa; linkAttesa = null; if (!g()) toast('Questo evento non c’è più: forse è già finito.'); }
  }, () => { const v = liveVoce; liveBusy = null; liveKo = true; liveDraw();
    if (v === 'auto') toast('Non sono arrivati tutti gli eventi.', 3200); else if (v === 'mano') toast('Ancora niente: la rete non risponde. Riprova tra poco.', 4200);
    if (koGiri < 3) setTimeout(() => { if (liveKo) liveLoad('zitto'); }, [15000, 45000, 120000][koGiri++]); });
  if (come === 'mano') liveDraw();
  return liveBusy;
}
const liveReady = location.protocol.startsWith('http') ? liveLoad('auto') : Promise.resolve();
addEventListener('online', () => { if (liveKo) liveLoad('zitto'); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && liveKo) liveLoad('zitto'); });
document.addEventListener('click', ev => { if (ev.target.closest?.('#liveKo, #liveKoB')) liveLoad('mano'); });
/* aperta da un link a una scheda: si va al suo giorno e la si apre. Se l'evento non è tra quelli di casa
   si aspetta il file del mattino prima di dire che non c'è più (al massimo 6 secondi). */
(() => { let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) {}
  if (!id || /[=&]/.test(id)) return;   /* v40 · il ritorno dall'accesso con Google porta dati dopo il #: non è una scheda */
  try { history.replaceState(null, '', hBase()); } catch (err) {}
  const ready = new Promise(r => { if (map.loaded()) r(); else map.once('load', r); }), pin = UUID.test(id);
  const go = () => { const e = byId(id); if (!e) return false; showDay(e); $('intro').hidden = true; ready.then(() => { if (!selected && !$('sheetWrap').firstElementChild) open(id); }); return true; };
  /* v40 · un pin di persona sta sulla bacheca: prima di dire che si è staccato si aspetta la prima lettura (al massimo 8 secondi) */
  if (!go()) Promise.race([Promise.all([liveReady, pin && cloud ? boardReady : null]), new Promise(r => setTimeout(r, pin ? 8000 : 6000))])
    .then(() => { if (go()) return; if (!pin && (liveKo || liveBusy)) { linkAttesa = go; return; }   /* v44.1 · il file non è ancora arrivato: si aspetta lui */
      toast(pin ? 'Questo pin si è già staccato.' : 'Questo evento non c’è più: forse è già finito.'); }); })();
$('add').classList.add('is-hello'); setTimeout(() => $('add').classList.remove('is-hello'), 2600);
map.once('load', () => { casa(); drawPins(visible()); riordinaTutto(); if (!calm.matches) { $('map').classList.add('is-boot'); setTimeout(() => $('map').classList.remove('is-boot'), 1400); } });
setInterval(() => { const n = mine.length; mine = mine.filter(e => e.e > Date.now()); if (mine.length !== n) store.set('pins', mine);
  if (selected && !byId(selected)) close(); else if (!document.activeElement?.matches?.('input,textarea')) render(); }, 30e3);
if (DD && $('intro')) $('intro').querySelector('.intro-tag')?.insertAdjacentHTML('afterend', ill('linea', 'ill-linea'));
/* v48 · all'apertura il simbolo apre gli occhi: è lui che dice mandi */
$('intro')?.querySelector('.lg-tile .lg-sheet')?.insertAdjacentHTML('beforeend', '<g class="fg-occhi">' + FOGLIO.occhi + '</g>');
document.querySelectorAll('.brand .lg-tile .lg-sheet').forEach(x => x.insertAdjacentHTML('beforeend', '<g class="fg-occhi">' + FOGLIO.occhi + '</g>'));   /* v46.6 · anche nel logo in alto */
/* v46.9 · gli occhi del logo in alto seguono il mouse, o l'ultimo tocco del dito. Sul logo guardano dritto; lontano, verso il punto */
{ const B = document.querySelector('.top .brand'), T = B && B.querySelector('.lg-tile'); let quando = 0, poi = 0;
  const guarda = (px, py) => { quando = performance.now(); const r = T.getBoundingClientRect(); if (!r.width) return; const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 70);
    const C = T.parentElement; C.style.setProperty('--ox', (-.26 + dx / d * k * 1.05).toFixed(2)); C.style.setProperty('--oy', (-.93 + dy / d * k * 1.25).toFixed(2)); C.classList.add('segue'); };
  /* al massimo una misura ogni 50 ms, e l'ultima posizione arriva sempre */
  const su = ev => { const x = ev.clientX, y = ev.clientY; clearTimeout(poi); if (performance.now() - quando >= 50) guarda(x, y); else poi = setTimeout(() => guarda(x, y), 50); };
  if (T) { addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') su(ev); }, { passive: true }); addEventListener('pointerdown', su, { passive: true }); } }
/* v46.18 · la faccina lascia la testata (lì resta solo la scritta) e va sulla mappa, a sinistra del cartellino */
{ const T = document.querySelector('.top .brand .lg-tile'), c = $('count'); if (T && c) { const m = document.createElement('span'); m.id = 'masc'; m.className = 'masc'; m.setAttribute('aria-hidden', 'true'); m.append(T); c.before(m);
    const d = document.createElement('button'); d.type = 'button'; d.id = 'mascDice'; d.className = 'masc-dice'; d.hidden = true; c.after(d); } }
/* v41 · il soprannome si riscrive sul server solo se non si sta tornando da Google: entrando in un profilo che c'è già vale il suo */
if (cloud) { sync(); setInterval(sync, 20e3); addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  if (nick.trim()) Promise.resolve(cloud.landed).then(r => { if (!r || r.how === 'cancelled' || r.how === 'failed') cloud.nick(nick.trim()).catch(() => {}); }, () => {}); }
if (conGoogle()) {
  /* riapre il modulo Attacca con quello che c'era scritto prima di partire */
  const riapri = b => { try { const at = [+b.at[0], +b.at[1]]; if (!inTavola(at) || !CATS[b.cat] || b.cat === 'utenti') return;
      mode = 'pin'; draft = { ...draft, cat: b.cat, tipo: tipoDi(b.cat, b.tipo) ? b.tipo : null, q: quandoOk(b.q) ? { o: b.q.o, h: b.q.h, m: b.q.m } : null, start: +b.start === -1 && quandoOk(b.q) ? -1 : STARTS[b.start] ? +b.start : 0, dur: DURS.some(x => x[1] === +b.dur) ? +b.dur : 3 * H, at: { lng: at[0], lat: at[1] } };
      $('intro').hidden = true; if (view !== 'map' && !wide.matches) setView('map'); mossa = true; map.jumpTo({ center: at, zoom: Z_VIE }); pinForm(b); } catch (err) { console.warn(err); } };
  /* vivo = la pagina è tornata dalla memoria del browser (indietro da Google): è ancora tutto sullo schermo, basta dirlo */
  const atterra = (r, vivo) => { if (!r || r.how === 'wait') return;
    const k = r.keep && typeof r.keep === 'object' ? r.keep : {}, poi = () => { if (vivo) return; if (k.bozza) riapri(k.bozza); else if (k.vista === 'me') { $('intro').hidden = true; setView('me'); } else if (view === 'me') drawPanel(); };
    if (r.how === 'cancelled') { toast('Accesso con Google annullato.', 3500); return poi(); }
    if (r.how === 'failed') { console.warn('accesso con Google:', r.error); toast('Non sono riuscito a entrare con Google. Riprova tra poco.', 4500); return poi(); }
    if (r.how !== 'linked' && r.how !== 'entered') return;
    const dopo = (pf, letto) => { if (pf && pf.nick) { nick = String(pf.nick).slice(0, 24); store.set('nick', nick); }
      if (letto) { myFace = pf && pf.photo ? pf.photo : null; store.set('face', myFace); }
      if (letto && !pf && nick.trim()) cloud.nick(nick.trim()).catch(() => {});   /* profilo Google nuovo: prende il soprannome che la persona aveva già */
      toast((r.how === 'linked' ? 'Sei dentro con Google. Pin e soprannome sono rimasti i tuoi.' : pf && pf.nick ? 'Bentornato @' + nick + '!' : 'Sei dentro con Google.') + (r.other ? ' Quello che avevi attaccato da ospite resta sulla mappa, ma non è più tuo.' : ''), r.other ? 7000 : 4000);
      sync(); poi();
      if (r.inpage) { if ($('f') && $('phW') && pinForm.bozza) pinForm(pinForm.bozza()); else if (view === 'me') drawPanel(); } };   /* v46.7 · entrato dal pulsante di Google senza lasciare la pagina */
    cloud.profile().then(pf => dopo(pf, true), () => dopo(null, false)); };
  /* se landed è ancora in attesa è un ritorno da Google: niente apertura animata sopra */
  Promise.race([cloud.landed, Promise.resolve(0)]).then(v => { if (v === 0) $('intro').hidden = true; }, () => {});
  Promise.resolve(cloud.landed).then(r => atterra(r, false), err => console.warn(err));
  addEventListener('sf-landed', ev => atterra(ev.detail, true));
  /* la foto profilo di chi è già dentro: si rilegge all'avvio, vale quella del server */
  if (dentro()) cloud.profile().then(pf => { const p = pf && pf.photo ? pf.photo : null; if (p !== myFace) { myFace = p; store.set('face', p); if (view === 'me') drawPanel(); } }, () => {});
}
/* v44 · i due tasti accanto alla legenda: «Condividi» e «Scarica l'app». In v43 era un tondo solo con una freccia, e Roberto
   il 28/12: «sembra una freccia e non c'entra niente con lo scaricare… un'icona separata per lo scaricare… se io metto il mouse
   o tocco una roba dovrebbe farmi vedere delle cose intorno». Ora sono due, ognuno col suo disegno e, dove c'è posto, col suo
   nome scritto. Col mouse sopra, o toccandoli, si apre lì sotto un foglietto con le scelte vere. Resta l'idea sua del 27/12:
   ogni tanto uno dei due si allunga in un invito («ti piace? falla girare») e dirada da solo: 9 secondi, poi 45, poi un
   minuto e mezzo, poi ogni due minuti e mezzo. Non parla sopra una scheda, un modulo o l'apertura */
{
  const leg = $('leg'), duo = document.createElement('div'), menu = document.createElement('div'), app = $('app');
  duo.id = 'duo'; duo.className = 'duo';
  const CAFFE = true && !!DONA[0];   /* v46.19 · il caffè come terzo tasto */
  duo.innerHTML = (CAFFE ? '<button type="button" id="caffe" class="duo__b is-dona" data-k="dona" aria-haspopup="true" aria-expanded="false"><i class="ti ti-coffee" aria-hidden="true"></i><span class="duo__t"></span></button>' : '') + '<button type="button" id="spinta" class="duo__b is-gira" data-k="gira" aria-haspopup="true" aria-expanded="false"><i class="ti ti-share" aria-hidden="true"></i><span class="duo__t"></span></button>'
    + '<button type="button" id="scarica" class="duo__b is-inst" data-k="inst" aria-haspopup="true" aria-expanded="false"><i class="ti ti-download" aria-hidden="true"></i><span class="duo__t"></span></button>';
  menu.id = 'spintaM'; menu.className = 'spinta-m'; menu.hidden = true; leg.after(duo, menu);
  const B = { gira: $('spinta'), inst: $('scarica'), dona: $('caffe') }, K = CAFFE ? ['dona', 'gira', 'inst'] : ['gira', 'inst'], O = ['gira', 'inst', 'dona'].filter(x => K.includes(x)), volte = {}, topo = ev => ev.pointerType === 'mouse';   /* il foglietto al passaggio è solo per il mouse vero: un dito tocca e basta */
  const NOME = { gira: 'Condividi', inst: 'Scarica l’app', dona: 'Offri un caffè' }, DICE = { gira: ['ti piace? falla girare', 'condividila con gli amici', 'più siamo, più si riempie'], inst: ['mettila sul telefono', 'scarica l’app, è gratis'], dona: ['offrici un tajut', 'offrici un caffè', 'un tajut per sfuei?'] };
  const dice = k => { const f = k === 'inst' && wide.matches ? ['scarica l’app, è gratis', 'installala, è un attimo'] : DICE[k]; return f[Math.max(0, (volte[k] || 1) - 1) % f.length]; };
  const ARIA = { gira: 'Condividi sfuei: mandala a qualcuno', inst: 'Scarica sfuei: mettila tra le tue app', dona: 'Offri un caffè a sfuei' };
  let stato = '', aperto = '', fisso = false, giro = 0, t1 = 0, t2 = 0, th = 0;
  const puoInst = () => !!instStato();
  const scrivi = () => { for (const k of K) { const on = stato === k; B[k].classList.toggle('is-on', on); B[k].classList.toggle('is-zitto', !!stato && !on);
    B[k].querySelector('.duo__t').textContent = on && !parla() ? dice(k) : NOME[k]; B[k].setAttribute('aria-label', ARIA[k]); }
    /* su PC la scritta la dice la faccina, al posto del cartellino «la nostra mappa», e il tasto giusto fa ciao */
    const d = $('mascDice'); if (d) { const on = !!stato && parla(); d.hidden = !on; app.classList.toggle('masc-parla', on); if (on) { d.textContent = dice(stato); d.dataset.k = stato; } } };
  const parla = () => duo.classList.contains('is-largo') && !!$('masc') && $('masc').offsetParent;
  /* quanto è largo ognuno dei due, a conti fatti (l'allungamento è animato: la misura a schermo arriverebbe tardi) */
  const larga = k => { const b = B[k], largo = duo.classList.contains('is-largo'); if (b.hidden || (stato && stato !== k && !largo)) return 0;
    return largo || stato === k ? Math.min(280, b.querySelector('i').offsetWidth + b.querySelector('.duo__t').offsetWidth + 4) : leg.offsetHeight; };
  const sinistra = () => { const w = K.map(larga).filter(Boolean); return leg.getBoundingClientRect().left - 8 - w.reduce((a, b) => a + b, 0) - 6 * Math.max(0, w.length - 1); };
  const urta = () => { const cr = $('count').getBoundingClientRect(), lr = leg.getBoundingClientRect(); return cr.width > 0 && cr.bottom > lr.top && cr.top < lr.bottom && cr.right > sinistra() - 10; };
  /* dove stanno: a sinistra della legenda, alti come lei. I nomi scritti si vedono solo se non arrivano al conto degli eventi;
     se nemmeno i due tondi ci stanno, il conto lascia giù «la nostra mappa» e, sugli schermi più stretti, anche «· N live».
     Mentre uno parla, se ci arriva, il conto sfuma */
  const posa = () => { if (!leg.offsetParent) return; B.inst.hidden = !puoInst();
    duo.style.top = leg.offsetTop + 'px'; duo.style.right = (leg.offsetParent.clientWidth - leg.offsetLeft + 8) + 'px'; duo.style.setProperty('--h', leg.offsetHeight + 'px');
    if (stato) return void app.classList.toggle('spinta-on', urta());
    app.classList.remove('spinta-stretta', 'spinta-fitta', 'spinta-on'); duo.classList.toggle('is-largo', wide.matches);
    if (wide.matches && urta()) duo.classList.remove('is-largo');
    if (urta()) app.classList.add('spinta-stretta'); if (urta()) app.classList.add('spinta-fitta'); };
  const mostra = k => { stato = K.includes(k) && !B[k].hidden ? k : ''; if (stato) volte[stato] = (volte[stato] || 0) + 1; scrivi(); posa(); };
  /* i foglietti. Condividi: le strade una per una. Scarica: il pulsante dove il browser lo permette, altrimenti come si fa */
  const giraPop = () => `<p class="spinta-m__h"><b>Manda sfuei a qualcuno</b><i class="spinta-fg" aria-hidden="true">${foglio('lato')}</i><span>È la nostra mappa: più siamo, più si riempie.</span></p><div class="gira__o">${giraOpz()}</div>${CAFFE ? '' : donaRiga()}`;
  const donaPop = () => `<p class="spinta-m__h"><b>Offri un caffè a sfuei</b><i class="spinta-fg dona__tz" aria-hidden="true">${ART.tazzina || ''}</i><span>Niente pubblicità, niente dati venduti: qui si va avanti a caffè (o a tajut).</span></p><a class="sf-btn sf-btn--primary dona__b" id="donaP" href="${esc(DONA[0])}" target="_blank" rel="noopener noreferrer">${ART.tazzina || ''}offri un caffè</a><p class="spinta-m__n"><i class="ti ti-external-link" aria-hidden="true"></i><span>Si apre ${esc(DONA[1])}, un sito a parte. Sei tu a decidere quanto, e sfuei resta gratis lo stesso.</span></p>`;
  const instPop = () => { const pc = wide.matches, url = appUrl().replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `<p class="spinta-m__h"><b>${pc ? 'Scarica sfuei' : 'Metti sfuei sul telefono'}</b><span>${pc ? 'Un’icona tra le tue app, e si apre in una finestra tutta sua. È gratis.' : 'Un’icona tra le tue app, e si apre a tutto schermo. È gratis.'}</span></p>${instCome(instStato(), 'instP')}${pc && url ? `<p class="spinta-m__n"><i class="ti ti-device-mobile" aria-hidden="true"></i><span>La vuoi sul telefono? Apri <b>${esc(url)}</b> dal telefono e tocca <b>Scarica</b>.</span></p>` : ''}`; };
  const chiudi = () => { clearTimeout(th); aperto = ''; fisso = false; menu.hidden = true; for (const x of K) B[x].setAttribute('aria-expanded', 'false'); };
  const apri = (k, pin) => { clearTimeout(th); if (B[k].hidden || !leg.offsetParent) return; if (stato) { clearTimeout(t2); mostra(''); prossimo(90000); }
    aperto = k; fisso = !!pin; menu.dataset.k = k; menu.innerHTML = k === 'inst' ? instPop() : k === 'dona' ? donaPop() : giraPop(); menu.hidden = false;
    for (const x of K) B[x].setAttribute('aria-expanded', String(x === k));
    const p = leg.offsetParent.getBoundingClientRect(), b = B[k].getBoundingClientRect(), w = menu.offsetWidth, x = Math.max(8, Math.min(b.right - p.left - w + 10, p.width - w - 8));
    menu.style.top = (b.bottom - p.top + 11) + 'px'; menu.style.left = x + 'px'; menu.style.right = 'auto'; menu.style.setProperty('--px', (b.right - larga(k) / 2 - p.left - x) + 'px');
    if ($('instP')) $('instP').onclick = () => { chiudi(); instChiedi(); }; };
  for (const k of K) { const b = B[k];
    b.onclick = ev => { ev.stopPropagation();
      if (k === 'inst' && instStato() === 'ready') { chiudi(); if (stato) { clearTimeout(t2); mostra(''); prossimo(90000); } return instChiedi(); }   /* dove il browser lo permette, un tocco e si installa */
      if (aperto === k && fisso) return chiudi(); apri(k, true); };
    b.addEventListener('pointerenter', ev => { if (!topo(ev)) return; clearTimeout(th); if (aperto !== k) th = setTimeout(() => apri(k, false), 140); });
    b.addEventListener('pointerleave', ev => { if (!topo(ev)) return; clearTimeout(th); if (aperto && !fisso) th = setTimeout(chiudi, 340); }); }
  menu.addEventListener('pointerenter', ev => { if (topo(ev)) clearTimeout(th); });
  menu.addEventListener('pointerleave', ev => { if (topo(ev) && aperto && !fisso) { clearTimeout(th); th = setTimeout(chiudi, 340); } });
  menu.onclick = ev => { if (ev.target.closest('#donaP')) store.set('donaFatto', Date.now()); if (ev.target.closest('[data-gira], #donaP')) setTimeout(chiudi, 0); };
  if ($('mascDice')) $('mascDice').onclick = ev => { ev.stopPropagation(); const k = $('mascDice').dataset.k; clearTimeout(t2); mostra(''); prossimo(90000); if (K.includes(k)) apri(k, true); };
  document.addEventListener('click', ev => { if (aperto && !ev.target.closest('#spintaM')) chiudi(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && aperto) chiudi(); });
  const libero = () => (wide.matches || view === 'map') && !selected && !sceglie() && !$('sheetWrap').firstElementChild && $('intro').hidden && $('addMenu').hidden && !aperto && !document.hidden;
  const serve = k => k === 'inst' ? puoInst() : k === 'dona' ? Date.now() - store.get('donaFatto', 0) > 7 * 864e5 : Date.now() - store.get('giraFatto', 0) > 3 * 864e5;   /* chi l'ha appena fatta girare non viene richiamato per tre giorni */
  const prossimo = ms => { clearTimeout(t1); t1 = setTimeout(() => { if (!libero()) return prossimo(8000);
    const ord = O.map((_, i) => O[(i + giro) % O.length]), k = ord.find(serve); giro++; if (!k) return prossimo(150000);
    mostra(k); clearTimeout(t2); t2 = setTimeout(() => { mostra(''); prossimo(giro < 2 ? 45000 : giro < 4 ? 90000 : 150000); }, 7000); }, ms); };
  addEventListener('resize', () => { chiudi(); posa(); }); if (window.ResizeObserver) { const ro = new ResizeObserver(posa); ro.observe(leg); ro.observe($('count')); }
  scrivi(); posa(); prossimo(store.get('intro', false) ? 9000 : 40000);   /* a chi apre sfuei per la prima volta si lascia il tempo di guardarla */
  window.__spinta = { mostra, prossimo, apri, chiudi, posa, ferma: () => { clearTimeout(t1); clearTimeout(t2); } };   /* per le prove */
}
addEventListener('claude:export', e => e.detail.setRows('#panel', visible().map(x => ({ Evento: x.t, Categoria: CATS[x.c].n, Quando: span(x), Dove: x.p, Descrizione: x.d }))));
/* ---------- v34: la testata si ritira. Scorrendo l'elenco restano logo, ricerca e giorni; categorie e schede scorrono via
   insieme alla lista (un px per ogni px scorso) e tornano appena si risale. Su telefono si ritira anche la barra in basso.
   I numeri vanno in variabili CSS: --sc e --sp solo su testata e schede (cambiano a ogni fotogramma: niente ricalcolo di tutta la pagina),
   le misure su #app. Il resto lo fa il blocco «v34» di app.css. ---------- */
function hdS() { return hdS.v || (hdS.v = { sc: 0, last: 0, max: 0, raf: 0, hd: document.querySelector('#side > header'), tabs: document.querySelector('.tabs') }); }
function hdApply() { const HD = hdS(), sc = HD.sc.toFixed(1), sp = HD.max ? (HD.sc / HD.max).toFixed(3) : '0'; HD.raf = 0;
  [HD.hd, HD.tabs].forEach(e => { e.style.setProperty('--sc', sc); e.style.setProperty('--sp', sp); }); $('app').classList.toggle('is-scrolled', $('panel').scrollTop > 2); }
function hdMeasure() {
  const HD = hdS(), a = $('app'), side = $('side'), hd = HD.hd, cats = $('cats'), w = wide.matches;
  const fix = [$('days'), hd.querySelector('.top')].find(e => e.offsetHeight) || hd, cs = getComputedStyle(hd);
  const hh = hd.offsetHeight, line = fix === hd ? 0 : fix.offsetTop + fix.offsetHeight + (w ? 6 : 2), ct = cats.offsetHeight ? cats.offsetTop : line;
  const pad = w ? parseFloat(getComputedStyle(side).paddingTop) || 0 : 0, th = 0, gap = 0, top = hd.querySelector('.top');   /* v44 · su PC le sezioni stanno dentro la testata */
  const oh = pad + hh + (w ? gap + th : 0), max = Math.max(0, w ? hh + gap + th - line : hh - (parseFloat(cs.paddingBottom) || 0) - line);
  HD.max = max < 8 ? 0 : max; HD.sc = Math.min(HD.sc, HD.max, Math.max(0, $('panel').scrollTop));
  a.style.setProperty('--oh', oh); a.style.setProperty('--tt', w ? pad + top.offsetTop + top.offsetHeight - HD.tabs.offsetHeight - 10 : pad + hh + gap); a.style.setProperty('--tg', Math.max(0, hh + gap - line)); a.style.setProperty('--cg', Math.max(0, ct - line));
  hdApply();
}
/* cambia la pagina: testata intera e lista dall'inizio */
function hdReset() { const HD = hdS(), p = $('panel'); HD.sc = 0; HD.last = 0; if (p.scrollTop) p.scrollTop = 0; hdMeasure(); }
/* cambia il giorno, la categoria o la ricerca: la lista riparte dall'inizio ma la testata resta com'è (ritirata se lo era) */
function listTop() { const HD = hdS(), p = $('panel'), t = Math.min(p.scrollTop, HD.sc); HD.last = t; if (p.scrollTop !== t) p.scrollTop = t; }
{
  const HD = hdS(), p = $('panel'), hd = HD.hd, tabs = HD.tabs;
  p.addEventListener('scroll', () => {
    const s = p.scrollTop, top = p.scrollHeight - p.clientHeight;
    if (s > top + 1) return;                                  // rimbalzo in fondo (iPhone): non conta
    const d = s - HD.last; HD.last = Math.max(0, s);
    const lim = top > HD.max + 60 ? HD.max : 0;               // lista corta: la testata resta dov'è
    HD.sc = s <= 0 ? 0 : Math.min(lim, s, Math.max(0, HD.sc + d));      // mai più ritirata di quanto si è scorso: sotto la testata non resta un buco
    if (!HD.raf) HD.raf = requestAnimationFrame(hdApply);
  }, { passive: true });
  /* su PC la rotella o il trackpad sopra la testata fanno scorrere la lista */
  [hd, tabs].forEach(el => el.addEventListener('wheel', ev => { if (wide.matches && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) p.scrollTop += ev.deltaY * (ev.deltaMode === 1 ? 16 : 1); }, { passive: true }));
  /* chi arriva con la tastiera su un comando nascosto lo deve vedere: la testata torna intera */
  [hd, tabs].forEach(el => el.addEventListener('focusin', ev => { if (HD.sc > 0 && ev.target.matches(':focus-visible')) { HD.sc = 0; hdApply(); } }));
  addEventListener('resize', hdMeasure); wide.addEventListener('change', hdReset);
  if (window.ResizeObserver) new ResizeObserver(hdMeasure).observe(hd);
  document.fonts?.ready?.then(hdMeasure);
  hdMeasure();
}
/* ---------- fine v34 ---------- */

/* v46.15 · tastiera nostra per la ricerca, su telefono: quella di sistema non si apre (inputmode none), i tasti scrivono nel campo */
(() => { const inp = $('q'), dito = matchMedia('(pointer: coarse)'); if (!inp) return;
  let sistema = false;   /* «tastiera del telefono»: chi la preferisce (dettatura, altre lingue) la riprende, fino alla prossima apertura dell'app */
  const serve = () => dito.matches && !wide.matches && !sistema;
  const STRATI = { a: [['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], ['su', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'via'], ['123', '’', 'spazio', '.', 'cerca']],
    n: [['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'], ['-', '/', ':', ';', '(', ')', '€', '&', '@', '"'], ['#', ',', '?', '!', '+', '=', '%', '*', 'via'], ['abc', '’', 'spazio', '.', 'cerca']] };
  const ACC = { a: 'àá', e: 'èé', i: 'ìí', o: 'òó', u: 'ùú' };
  const NOMI = { su: ['Maiuscola', '<i class="ti ti-arrow-big-up" aria-hidden="true"></i>'], via: ['Cancella', '<i class="ti ti-backspace" aria-hidden="true"></i>'], spazio: ['Spazio', '<span>spazio</span>'], cerca: ['Cerca', '<i class="ti ti-search" aria-hidden="true"></i>cerca'], '123': ['Numeri e simboli', '123'], abc: ['Lettere', 'abc'] };
  let kb = null, strato = 'a', su = false, lungo = 0, ripeti = 0, pop = null;
  const scrivi = ch => { const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a; inp.setRangeText(ch, a, b, 'end'); inp.dispatchEvent(new Event('input', { bubbles: true })); };
  const togli = () => { const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a; if (a === b && !a) return; inp.setRangeText('', a === b ? a - 1 : a, b, 'end'); inp.dispatchEvent(new Event('input', { bubbles: true })); };
  const disegna = () => { kb.className = 'kb' + (su ? ' is-su' : '') + ' kb-' + strato;
    kb.innerHTML = `<button type="button" class="kb-sis" data-k="sis">tastiera del telefono</button><button type="button" class="kb-giu" data-k="giu" aria-label="Chiudi la tastiera"><i class="ti ti-chevron-down" aria-hidden="true"></i></button>` + STRATI[strato].map((r, i) => `<div class="kb-r r${i}">${r.map(k => NOMI[k]
      ? `<button type="button" class="kb-k is-${k === '123' || k === 'abc' ? 'strato' : k}" data-k="${k}" aria-label="${NOMI[k][0]}"${k === 'su' ? ` aria-pressed="${su}"` : ''}>${NOMI[k][1]}</button>`
      : `<button type="button" class="kb-k${ACC[k] ? ' ha-acc' : ''}" data-c="${esc(k)}">${esc(su ? k.toUpperCase() : k)}</button>`).join('')}</div>`).join(''); };
  const popVia = () => { pop?.remove(); pop = null; };
  const chiudi = () => { clearTimeout(lungo); clearInterval(ripeti); popVia(); if (kb) kb.hidden = true; document.documentElement.classList.remove('kb-on'); };
  const apri = () => { if (!serve()) return; if (!kb) { kb = document.createElement('div'); kb.id = 'kb'; kb.setAttribute('role', 'group'); kb.setAttribute('aria-label', 'Tastiera di sfuei');
      document.body.appendChild(kb);
      /* i tasti non rubano il fuoco al campo: il cursore resta dov'è */
      const giu = ev => { ev.preventDefault(); const b = ev.target.closest('button'); if (!b) return popVia();
        if (b.dataset.a) { scrivi(b.dataset.a); if (su) { su = false; disegna(); } return popVia(); } popVia();
        b.classList.add('is-giu'); try { navigator.vibrate && navigator.vibrate(8); } catch (e) {}
        const k = b.dataset.k, c = b.dataset.c;
        if (k === 'via') { togli(); clearTimeout(lungo); lungo = setTimeout(() => { ripeti = setInterval(togli, 70); }, 420); }
        else if (c && ACC[c]) { clearTimeout(lungo); lungo = setTimeout(() => { lungo = 0; const r = b.getBoundingClientRect(); pop = document.createElement('div'); pop.className = 'kb-pop';
          pop.innerHTML = [...ACC[c]].map(x => `<button type="button" class="kb-k" data-a="${su ? x.toUpperCase() : x}">${su ? x.toUpperCase() : x}</button>`).join(''); kb.appendChild(pop);
          const kr = kb.getBoundingClientRect(); pop.style.left = Math.max(4, Math.min(kr.width - pop.offsetWidth - 4, r.left - kr.left + r.width / 2 - pop.offsetWidth / 2)) + 'px'; pop.style.top = (r.top - kr.top - pop.offsetHeight - 6) + 'px'; b.dataset.lungo = '1'; }, 380); } };
      const su_ = ev => { clearInterval(ripeti); const b = kb.querySelector('.is-giu'); if (!b) return; b.classList.remove('is-giu'); const k = b.dataset.k, c = b.dataset.c; if (c && ACC[c]) clearTimeout(lungo);
        if (ev.type === 'touchcancel') return; if (k === 'via') return clearTimeout(lungo);
        if (b.dataset.lungo) { delete b.dataset.lungo; return; }
        if (c) { scrivi(su ? c.toUpperCase() : c); if (su) { su = false; disegna(); } }
        else if (k === 'spazio') scrivi(' '); else if (k === 'su') { su = !su; disegna(); } else if (k === '123' || k === 'abc') { strato = k === '123' ? 'n' : 'a'; su = false; disegna(); }
        else if (k === 'cerca') { inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); inp.blur(); chiudi(); }
        else if (k === 'giu') { inp.blur(); chiudi(); }
        else if (k === 'sis') { sistema = true; inp.blur(); veste(); setTimeout(() => inp.focus(), 80); } };
      /* eventi del dito, non del puntatore: tenendo premuto il browser annulla il puntatore, il dito no. Il mouse resta come riserva */
      kb.addEventListener('touchstart', giu, { passive: false }); kb.addEventListener('touchend', su_); kb.addEventListener('touchcancel', su_);
      kb.addEventListener('mousedown', giu); kb.addEventListener('mouseup', su_); kb.addEventListener('contextmenu', ev => ev.preventDefault()); }
    strato = 'a'; su = false; disegna(); kb.hidden = false; document.documentElement.classList.add('kb-on'); };
  const veste = () => { if (serve()) inp.setAttribute('inputmode', 'none'); else { inp.removeAttribute('inputmode'); chiudi(); } };
  veste(); dito.addEventListener?.('change', veste); wide.addEventListener?.('change', veste);
  inp.addEventListener('focus', apri); inp.addEventListener('click', () => { if (serve() && (!kb || kb.hidden)) apri(); }); inp.addEventListener('blur', chiudi);
})();
}
