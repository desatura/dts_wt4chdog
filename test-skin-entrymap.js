// Tes skin + chart peta entry 3 Des 2026 (dts.html).
// dtsSkinSet/Get/Init, dtsEmaSeries/Last, dtsHeatColor, dtsEntryZones,
// dtsEmaLegendHtml, dtsEntryMapDraw, hmDraw param extra — diekstrak ASLI dari file.
// Canvas di-mock (2D). Data sintetis: candle random-walk deterministik ~3650, TANPA angka demo preview.
const fs = require('fs');
const src = fs.readFileSync('/home/hatch/workspace/github-push/dts_wt4chdog/dts.html', 'utf8');

function extractFn(name) {
  const i = src.indexOf('function ' + name);
  if (i < 0) throw new Error('fungsi ' + name + ' tidak ketemu');
  let j = src.indexOf('{', i), depth = 0;
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(i, k + 1); }
  }
  throw new Error('kurung ' + name + ' tidak seimbang');
}

let pass = 0, fail = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + ' | dapat: ' + JSON.stringify(got) + ' | harap: ' + JSON.stringify(want));
  ok ? pass++ : fail++;
}

global.PC = { dec: 2 };
global.fx = v => v == null ? '—' : (+v).toFixed(2);

// ── konstanta skin/EMA (nilai harus sama persis dengan yang di file) ──
const DTS_EMA_PERIODS = [30, 75, 200, 330, 550];
const DTS_EMA_COLORS = ['#22d3ee', '#34d399', '#fbbf24', '#fb923c', '#f87171'];
check('DTS_EMA_PERIODS di file = 30/75/200/330/550', src.indexOf('var DTS_EMA_PERIODS = [30, 75, 200, 330, 550];') >= 0, true);
check('DTS_EMA_COLORS di file sama', src.indexOf("var DTS_EMA_COLORS = ['#22d3ee', '#34d399', '#fbbf24', '#fb923c', '#f87171'];") >= 0, true);

// ── fungsi asli dari file ──
const ema = eval('(' + extractFn('ema').replace(/^function ema/, 'function') + ')');
const closes = eval('(' + extractFn('closes').replace(/^function closes/, 'function') + ')');
const last = eval('(' + extractFn('last').replace(/^function last/, 'function') + ')');
const f2 = eval('(' + extractFn('f2').replace(/^function f2/, 'function') + ')');
const hmColor = eval('(' + extractFn('hmColor').replace(/^function hmColor/, 'function') + ')');
const hmP99 = eval('(' + extractFn('hmP99').replace(/^function hmP99/, 'function') + ')');
const hmTx = eval('(' + extractFn('hmTx').replace(/^function hmTx/, 'function') + ')');
const hmDraw = eval('(' + extractFn('hmDraw').replace(/^function hmDraw/, 'function') + ')');
const dtsHeatColor = eval('(' + extractFn('dtsHeatColor').replace(/^function dtsHeatColor/, 'function') + ')');
const dtsEmaSeries = eval('(' + extractFn('dtsEmaSeries').replace(/^function dtsEmaSeries/, 'function') + ')');
const dtsChartSeries = eval('(' + extractFn('dtsChartSeries').replace(/^function dtsChartSeries/, 'function') + ')');
const dtsEmaLast = eval('(' + extractFn('dtsEmaLast').replace(/^function dtsEmaLast/, 'function') + ')');
const dtsEntryZones = eval('(' + extractFn('dtsEntryZones').replace(/^function dtsEntryZones/, 'function') + ')');
const dtsEmaLegendHtml = eval('(' + extractFn('dtsEmaLegendHtml').replace(/^function dtsEmaLegendHtml/, 'function') + ')');
const dtsEntryMapDraw = eval('(' + extractFn('dtsEntryMapDraw').replace(/^function dtsEntryMapDraw/, 'function') + ')');
const dtsSkinSet = eval('(' + extractFn('dtsSkinSet').replace(/^function dtsSkinSet/, 'function') + ')');
const dtsSkinGet = eval('(' + extractFn('dtsSkinGet').replace(/^function dtsSkinGet/, 'function') + ')');
const dtsSkinInit = eval('(' + extractFn('dtsSkinInit').replace(/^function dtsSkinInit/, 'function') + ')');

// ── mock browser minimal ──
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
const dataset = {};
global.document = { documentElement: { dataset }, querySelector: () => null };
let mapDrawCalls = 0;
global.mapDraw = function () { mapDrawCalls++; };
const selMock = { value: 'default', listeners: {}, addEventListener: function (ev, fn) { this.listeners[ev] = fn; } };
global.$ = function (id) { return id === 'skinSel' ? selMock : null; };

// ── 1. Skin: default saat pertama, ganti + simpan, nilai aneh → default ──
check('dtsSkinGet() default saat dataset kosong', dtsSkinGet(), 'default');
check("dtsSkinSet('futuristik') mengembalikan nama", dtsSkinSet('futuristik'), 'futuristik');
check('dataset.skin jadi futuristik', dataset.skin, 'futuristik');
check("localStorage dts_skin = futuristik", store['dts_skin'], 'futuristik');
check('select ikut tersinkron ke futuristik', selMock.value, 'futuristik');
check('ganti skin memicu mapDraw sekali', mapDrawCalls, 1);
check('dtsSkinGet() baca futuristik', dtsSkinGet(), 'futuristik');
check("dtsSkinSet('bogus') jatuh ke default", dtsSkinSet('bogus'), 'default');
check('dataset.skin kembali default', dataset.skin, 'default');
check("localStorage dts_skin = default", store['dts_skin'], 'default');
delete store['dts_skin'];
dataset.skin = undefined;
dtsSkinInit();
check('dtsSkinInit tanpa simpanan → default', dataset.skin, 'default');
check('dtsSkinInit set select ke default', selMock.value, 'default');
store['dts_skin'] = 'futuristik';
dtsSkinInit();
check('dtsSkinInit memulihkan futuristik dari localStorage', dataset.skin, 'futuristik');
check('dtsSkinInit pasang listener change di select', typeof selMock.listeners['change'], 'function');
check('dtsSkinInit set select ke futuristik', selMock.value, 'futuristik');
dtsSkinSet('default');

// ── 2. String statis: dropdown + CSS skin + legenda ada di file ──
check('dropdown #skinSel ada', src.indexOf('id="skinSel"') >= 0, true);
check('opsi Default ada (tanpa embel Asli)', src.indexOf('>Default<') >= 0 && src.indexOf('Default — Asli') < 0, true);
check('opsi Futuristik ada', src.indexOf('>Futuristik<') >= 0, true);
check('label SKIN · WARNA dihapus (pemilih segaris)', src.indexOf('SKIN · WARNA') < 0, true);
check('kotak warna swatch dihapus (dropdown saja)', src.indexOf('class="skin-sw"') < 0, true);
check('CSS html[data-skin="futuristik"] ada', src.indexOf('html[data-skin="futuristik"]') >= 0, true);
check('globe: panel #globeCard ada', src.indexOf('id="globeCard"') >= 0, true);
check('globe: canvas #dtsGlobe ada', src.indexOf('id="dtsGlobe"') >= 0, true);
check('globe: disembunyikan di Default', src.indexOf('#globeCard{display:none}') >= 0, true);
check('globe: tampil hanya di Futuristik', src.indexOf('html[data-skin="futuristik"] #globeCard{display:block') >= 0, true);
check('globe: fungsi dtsGlobeDraw ada', src.indexOf('function dtsGlobeDraw()') >= 0, true);
check('globe: 340 titik Fibonacci', src.indexOf('a < 340') >= 0, true);
check('globe: interval 100ms hemat CPU', src.indexOf('setInterval(dtsGlobeDraw, 100)') >= 0, true);
check('globe: berhenti saat tab disembunyikan', src.indexOf("document.hidden") >= 0, true);
check('globe: footer pakai feed live', src.indexOf('globeFeed') >= 0 && src.indexOf('S.priceHost') >= 0, true);
check('globe: footer latensi dari poll', src.indexOf('globeLat') >= 0 && src.indexOf('S._pollMs') >= 0, true);
check('html tag bawa data-skin="default"', src.indexOf('<html lang="id" data-theme="brain" data-skin="default">') >= 0, true);
check('div #emaLegend ada di mapCard', src.indexOf('id="emaLegend"') >= 0, true);
check('tema brain asli tidak berubah (:root --bg #070b07)', src.indexOf('--bg:#070b07; --panel:#0c120c;') >= 0, true);
check('init() memanggil dtsSkinInit', src.indexOf('dtsSkinInit();') >= 0, true);
check('dtsSrRender menyimpan cache zona S._srLast', src.indexOf('S._srLast = { d: d, at: Date.now() }') >= 0, true);

// ── 3. EMA: gating kanonis (null bila bar < periode) ──
check('ema([10..14],3) terakhir = 13.0625', last(ema([10, 11, 12, 13, 14], 3)), 13.0625);
check('ema([10..14],3) = [null,null,11.25,12.125,13.0625]', ema([10, 11, 12, 13, 14], 3), [null, null, 11.25, 12.125, 13.0625]);

// Candle sintetis deterministik (LCG) — 700 bar ~3600-3660.
let seed = 12345;
function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
function makeCandles(n, start) {
  const out = []; let p = start;
  for (let i = 0; i < n; i++) {
    const o = p, c = o + (rnd() - 0.48) * 2.2;
    const h = Math.max(o, c) + rnd() * 1.2, l = Math.min(o, c) - rnd() * 1.2;
    out.push({ t: 1796170000000 + i * 900000, o, h, l, c, v: 100 });
    p = c;
  }
  return out;
}
const c140 = makeCandles(140, 3600);
const c700 = makeCandles(700, 3600);
const cl140 = closes(c140), cl700 = closes(c700);
const s140 = dtsEmaSeries(cl140);
const s700 = dtsEmaSeries(cl700);
check('EMA30 terdefinisi di 140 bar', s140[30].last != null && isFinite(s140[30].last), true);
check('EMA75 terdefinisi di 140 bar', s140[75].last != null && isFinite(s140[75].last), true);
check('EMA200 null di 140 bar (butuh 200)', s140[200].last, null);
check('EMA330 null di 140 bar', s140[330].last, null);
check('EMA550 null di 140 bar', s140[550].last, null);
check('EMA200 terdefinisi di 700 bar', s700[200].last != null && isFinite(s700[200].last), true);
check('EMA330 terdefinisi di 700 bar', s700[330].last != null && isFinite(s700[330].last), true);
check('EMA550 terdefinisi di 700 bar', s700[550].last != null && isFinite(s700[550].last), true);
check('EMA30 (700 bar) != EMA550 (700 bar)', s700[30].last !== s700[550].last, true);
check('seri EMA30 panjang = jumlah close', s700[30].series.length, 700);
check('seri EMA550 null sebelum bar 550', s700[550].series.slice(0, 549).every(v => v === null), true);
check('seri EMA550 terdefinisi dari bar 550', s700[550].series[549] != null && s700[550].series[699] != null, true);

// ── 4. dtsEmaLast: seri panjang diutamakan, fallback seri pendek ──
global.baseTFKey = () => 'M15';
global.S = { candles: { M15: { asc: c140 } }, longCandles: {}, live: 3651.5 };
let el = dtsEmaLast();
check('dtsEmaLast seri pendek: EMA30 ada', el[30] != null, true);
check('dtsEmaLast seri pendek: EMA200 null', el[200], null);
check('dtsEmaLast seri pendek: EMA550 null', el[550], null);
global.S.longCandles = { M15: { asc: c700 } };
el = dtsEmaLast();
check('dtsEmaLast seri panjang: EMA200 ada', el[200] != null, true);
check('dtsEmaLast seri panjang: EMA550 ada', el[550] != null, true);
check('dtsEmaLast seri panjang = nilai dari seri 700 bar', el[550], s700[550].last);
global.S = { candles: {}, longCandles: {} };
check('dtsEmaLast tanpa candle → null', dtsEmaLast(), null);
global.S = { candles: { M15: { asc: c140 } }, longCandles: {}, live: 3651.5 };

// ── 5. dtsHeatColor: biru dingin → merah panas ──
check('dtsHeatColor(0) hue 215 biru', dtsHeatColor(0).indexOf('hsla(215,'), 0);
check('dtsHeatColor(1) hue 0 merah', dtsHeatColor(1).indexOf('hsla(0,'), 0);
check('dtsHeatColor(0.5) hue ~108', dtsHeatColor(0.5).indexOf('hsla(108,'), 0);
check('dtsHeatColor dijepit di atas (2 == 1)', dtsHeatColor(2), dtsHeatColor(1));
check('dtsHeatColor dijepit di bawah (-1 == 0)', dtsHeatColor(-1), dtsHeatColor(0));

// ── 6. dtsEntryZones: zona live dari d + koridor Entry ──
const fakeD = {
  atr: 4.35, px: 3651.5,
  sndSup: [{ lo: 3658, hi: 3660, type: 'RBD', sc: 7.2 }],
  sndDem: [{ lo: 3642, hi: 3644, type: 'DBR', sc: 6.8 }],
  fvgBull: { lo: 3646, hi: 3647.5 }, fvgBear: { lo: 3652, hi: 3653.5 },
};
const fakeLv = [
  { n: 'ENTRY', p: 3649, c: '#fbbf24' },
  { n: 'SL', p: 3644, c: '#f23645' },
  { n: 'TP', p: 3658, c: '#089981' },
];
const zones = dtsEntryZones(fakeD, fakeLv);
check('zona berjumlah 5 (supply+demand+2 FVG+entry)', zones.length, 5);
check('zona supply benar', zones.some(z => z.kind === 'supply' && z.lo === 3658 && z.hi === 3660), true);
check('zona demand benar', zones.some(z => z.kind === 'demand' && z.lo === 3642 && z.hi === 3644), true);
check('zona FVG bull+ bear ada', zones.filter(z => z.kind === 'fvg').length, 2);
const ez = zones.find(z => z.kind === 'entry');
check('zona entry ada + pulse', !!ez && ez.pulse, true);
check('koridor entry = ENTRY ±0,1 ATR (3648.57–3649.44)', [Math.round(ez.lo * 100) / 100, Math.round(ez.hi * 100) / 100], [3648.57, 3649.44]);
check('label entry berisi ZONA ENTRY', ez.label.indexOf('ZONA ENTRY') === 0, true);
check('boost entry paling besar (0.42)', ez.boost, 0.42);
const zonesNoEntry = dtsEntryZones({ atr: 4.35, sndSup: [], sndDem: [] }, [{ n: 'SL', p: 3644, c: '#f23645' }]);
check('tanpa ENTRY di lv → tidak ada zona entry', zonesNoEntry.some(z => z.kind === 'entry'), false);
const zonesBad = dtsEntryZones({ atr: 4.35, sndSup: [{ lo: 3660, hi: 3658, type: 'RBD' }], sndDem: [] }, []);
check('zona lo>hi dibuang', zonesBad.length, 0);
check('dtsEntryZones tanpa fvg/atr nol tidak throw', (() => { try { dtsEntryZones({ atr: 0, sndSup: [], sndDem: [] }, []); return true; } catch (e) { return false; } })(), true);

// ── 7. dtsEmaLegendHtml ──
const lgFull = dtsEmaLegendHtml({ 30: 3650.12, 75: 3648.5, 200: 3640, 330: 3635.25, 550: 3630.75 });
check('legenda memuat kelima EMA', ['EMA30', 'EMA75', 'EMA200', 'EMA330', 'EMA550'].every(k => lgFull.indexOf(k) >= 0), true);
check('legenda memuat warna EMA30 cyan', lgFull.indexOf('#22d3ee') >= 0, true);
check('legenda memuat nilai terformat (3650,12)', lgFull.indexOf('3650,12') >= 0, true);
const lgNull = dtsEmaLegendHtml({ 30: 3650.12, 75: 3648.5, 200: null, 330: null, 550: null });
check('legenda EMA tak terdefinisi tampil —', (lgNull.match(/—/g) || []).length, 3);
check('legenda null semua tetap 5 entri', (dtsEmaLegendHtml(null).match(/EMA/g) || []).length, 5);

// ── 8. dtsEntryMapDraw: gambar peta entry dari data live ──
function mockCanvas(W, H) {
  const calls = { rect: [], text: [], stroke: [], strokeRect: [], save: 0, restore: 0 };
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1, shadowBlur: 0, shadowColor: '', _dash: [],
    clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
    save() { calls.save++; }, restore() { calls.restore++; },
    stroke() { calls.stroke.push({ style: this.strokeStyle, w: this.lineWidth, dash: (this._dash || []).slice() }); },
    setLineDash(d) { this._dash = d; },
    strokeRect(x, y, w, h) { calls.strokeRect.push([x, y, w, h, this.strokeStyle]); },
    fillRect(x, y, w, h) { calls.rect.push([x, y, w, h, this.fillStyle, this.globalAlpha]); },
    fillText(t, x, y) { calls.text.push([String(t), x, y, this.fillStyle]); },
    measureText(t) { return { width: String(t).length * 6 }; },
  };
  return { cv: { width: W, height: H, getContext: () => ctx }, calls };
}
const c120 = c700.slice(-120);
const emasWin = {};
DTS_EMA_PERIODS.forEach(p => { emasWin[p] = s700[p].series.slice(700 - 120); });
const mapData = {
  candles: c120, zones,
  lines: fakeLv.concat([{ n: 'NOW', p: 3651.5, c: '#1c241c', d: 1 }]),
  emas: emasWin, live: 3651.5, nowLabel: 'NOW',
};
const m1 = mockCanvas(760, 320);
let threw1 = null, ok1 = false;
try { ok1 = dtsEntryMapDraw(m1.cv, mapData); } catch (e) { threw1 = e.message; }
check('dtsEntryMapDraw data lengkap → true tanpa throw', [ok1, threw1], [true, null]);
check('latar gelap Futuristik #04070a penuh di awal', m1.calls.rect[0] && m1.calls.rect[0][4] === '#04070a' && m1.calls.rect[0][2] === 760 && m1.calls.rect[0][3] === 320, true);
check('heat terisi (rect hsla ada)', m1.calls.rect.some(r => String(r[4]).indexOf('hsla(') === 0), true);
check('pita supply terisi rgba merah', m1.calls.rect.some(r => r[4] === 'rgba(248,113,113,.13)'), true);
check('pita demand terisi rgba hijau', m1.calls.rect.some(r => r[4] === 'rgba(52,211,153,.12)'), true);
check('label ZONA ENTRY tampil', m1.calls.text.some(t => t[0].indexOf('ZONA ENTRY') === 0), true);
check('label SUPPLY tampil', m1.calls.text.some(t => t[0].indexOf('SUPPLY') === 0), true);
check('label DEMAND tampil', m1.calls.text.some(t => t[0].indexOf('DEMAND') === 0), true);
check('chip ENTRY tampil', m1.calls.text.some(t => t[0].indexOf('ENTRY') === 0), true);
check('chip SL tampil', m1.calls.text.some(t => t[0].indexOf('SL') === 0), true);
check('chip TP tampil', m1.calls.text.some(t => t[0].indexOf('TP') === 0), true);
check('chip NOW tampil', m1.calls.text.some(t => t[0].indexOf('NOW') === 0), true);
check('garis harga bercahaya #eafcff ada', m1.calls.stroke.some(s => s.style === '#eafcff'), true);
DTS_EMA_COLORS.forEach((col, i) => {
  check('garis EMA' + DTS_EMA_PERIODS[i] + ' warna ' + col + ' ada', m1.calls.stroke.some(s => s.style === col), true);
});
check('garis level ENTRY putus-putus [6,4] (beda dari EMA solid)', m1.calls.stroke.some(s => s.style === '#fbbf24' && JSON.stringify(s.dash) === JSON.stringify([6, 4])), true);
check('garis harga terakhir putus-putus ada', m1.calls.stroke.some(s => s.style === 'rgba(215,230,238,.4)' && JSON.stringify(s.dash) === JSON.stringify([4, 4])), true);
check('tag harga terakhir tampil (angka close saja)', m1.calls.text.some(t => t[0] === fx(c120[c120.length - 1].c)), true);
check('save/restore seimbang', m1.calls.save, m1.calls.restore);

const mShort = mockCanvas(760, 320);
check('candle <30 → false', dtsEntryMapDraw(mShort.cv, { candles: c120.slice(0, 10), zones: [], lines: [], emas: {}, live: 3651.5 }), false);
check('cv null → false', dtsEntryMapDraw(null, mapData), false);
check('data null → false', dtsEntryMapDraw(mShort.cv, null), false);
const mEmpty = mockCanvas(760, 320);
let threwE = null, okE = false;
try { okE = dtsEntryMapDraw(mEmpty.cv, { candles: c120, zones: [], lines: [], emas: {}, live: null }); } catch (e) { threwE = e.message; }
check('zona+garis kosong tetap gambar (true, tanpa throw)', [okE, threwE], [true, null]);
const emasNull = {};
DTS_EMA_PERIODS.forEach(p => { emasNull[p] = new Array(120).fill(null); });
const mNull = mockCanvas(760, 320);
dtsEntryMapDraw(mNull.cv, { candles: c120, zones, lines: fakeLv, emas: emasNull, live: 3651.5 });
check('EMA semua null → tidak ada garis EMA solid (garis level ENTRY amber #fbbf24 putus-putus bukan EMA200)', DTS_EMA_COLORS.every(col => !mNull.calls.stroke.some(s => s.style === col && s.dash.length === 0)), true);
check('EMA semua null → garis harga tetap ada', mNull.calls.stroke.some(s => s.style === '#eafcff'), true);

// ── 8b. Tembok BID/ASK di chart Futuristik (Dody 3 Des 2026: di Default ada, di Futuristik tidak ada) ──
check('helper dtsEntryWalls ada', src.indexOf('function dtsEntryWalls(live)') >= 0, true);
check('dtsEntryMapData kembalikan walls', src.indexOf('walls: walls') >= 0, true);
check('chip tembok tampilkan harga + jumlah (tanpa tulisan BID/ASK)', src.indexOf("var tx = fx(w.p) + ' · '") >= 0, true);
const wcLast = c120[c120.length - 1].c;
const mWall = mockCanvas(760, 320);
let threwW = null, okW = false;
try { okW = dtsEntryMapDraw(mWall.cv, Object.assign({}, mapData, { walls: [{ s: 'b', p: wcLast - 2, q: 250 }, { s: 'a', p: wcLast + 2, q: 120 }] })); } catch (e) { threwW = e.message; }
check('peta entry + walls → true tanpa throw', [okW, threwW], [true, null]);
check('chip BID tampil sebagai harga + jumlah', mWall.calls.text.some(t => t[0] === fx(wcLast - 2) + ' · 250'), true);
check('chip ASK tampil sebagai harga + jumlah', mWall.calls.text.some(t => t[0] === fx(wcLast + 2) + ' · 120'), true);
check('tidak ada tulisan BID/ASK di chip tembok', !mWall.calls.text.some(t => t[0].indexOf('BID ') === 0 || t[0].indexOf('ASK ') === 0), true);
check('garis tembok BID hijau putus-putus [2,3]', mWall.calls.stroke.some(s => s.style === '#34d399' && JSON.stringify(s.dash) === JSON.stringify([2, 3])), true);
check('garis tembok ASK merah putus-putus [2,3]', mWall.calls.stroke.some(s => s.style === '#f87171' && JSON.stringify(s.dash) === JSON.stringify([2, 3])), true);
const mNoWall = mockCanvas(760, 320);
dtsEntryMapDraw(mNoWall.cv, mapData);
check('tanpa walls → tidak ada chip harga tembok', !mNoWall.calls.text.some(t => t[0] === fx(wcLast - 2) + ' · 250' || t[0] === fx(wcLast + 2) + ' · 120'), true);
check('chip BID di kolom label kanan (x=650, lebar 110) — tidak menutup plot', mWall.calls.rect.some(r => r[0] === 650 && r[2] === 110 && r[4] === '#34d399'), true);
check('tidak ada chip BID/ASK di dalam plot (x<648)', !mWall.calls.rect.some(r => (r[4] === '#34d399' || r[4] === '#f87171') && r[0] < 648), true);
const mClash = mockCanvas(760, 320);
dtsEntryMapDraw(mClash.cv, Object.assign({}, mapData, { lines: [{ n: 'ENTRY', p: wcLast, c: '#fbbf24' }], walls: [{ s: 'a', p: wcLast, q: 250 }] }));
const tEntry = mClash.calls.text.find(t => t[0].indexOf('ENTRY') === 0);
const tAsk = mClash.calls.text.find(t => t[0] === fx(wcLast) + ' · 250' && t[1] === 653); /* chip tembok di x=653; tag harga terakhir di x=655 */
check('tembok sejajar level → chip digeser, tidak menumpuk', tEntry && tAsk && Math.abs(tAsk[2] - tEntry[2]) >= 17, true);

// ── 9. hmDraw param extra: garis level EMA di Bookmap Default, tanpa extra = perilaku lama ──
const BN = 0.36;
function snap(mid, walls) {
  const B = {}, A = {};
  walls.forEach(w => {
    const k = Math.round(w[0] / BN);
    if (w[0] < mid) B[k] = w[1]; else A[k] = w[1];
  });
  return { t: 1796170000000, mid, B, A, ob: 0, oa: 0, e: 0 };
}
const snaps = [
  snap(3610.0, [[3612, 1000], [3605, 100], [3600, 5]]),
  snap(3610.2, [[3612, 1000], [3605, 100], [3600, 5]]),
  snap(3610.4, [[3612, 1000], [3605, 100], [3600, 5]]),
  snap(3610.3, [[3612, 1000], [3605, 100], [3600, 5]]),
  snap(3610.5, [[3612, 1000], [3605, 100], [3600, 5]]),
];
global.SMC = { hm: snaps, bin: BN, pulls: [] };
global.S = { live: 3610.5 };
const hm1 = mockCanvas(760, 320);
let threwH = null;
try { hmDraw(hm1.cv, null, [{ p: 3609, c: '#22d3ee', d: 1 }, { p: 3615, c: '#34d399', d: 1 }]); } catch (e) { threwH = e.message; }
check('hmDraw + extra tidak throw', threwH, null);
check('garis extra EMA30 cyan putus-putus ada', hm1.calls.stroke.some(s => s.style === '#22d3ee' && JSON.stringify(s.dash) === JSON.stringify([3, 3])), true);
check('garis extra EMA75 hijau putus-putus ada', hm1.calls.stroke.some(s => s.style === '#34d399' && JSON.stringify(s.dash) === JSON.stringify([3, 3])), true);
const hm2 = mockCanvas(760, 320);
hmDraw(hm2.cv, null);
check('hmDraw tanpa extra → tidak ada garis EMA', !hm2.calls.stroke.some(s => s.style === '#22d3ee' || s.style === '#34d399'), true);
check('hmDraw tanpa extra → latar krem tetap pertama', hm2.calls.rect[0] && hm2.calls.rect[0][4] === '#fbf7ee', true);
const hm3 = mockCanvas(760, 320);
hmDraw(hm3.cv, null, [{ p: 99999, c: '#22d3ee', d: 1 }]);
check('garis extra di luar jangkauan harga diabaikan', !hm3.calls.stroke.some(s => s.style === '#22d3ee'), true);

// ── 10. REGRESI 3 Des 2026: chart Default kosong — mapDraw pernah memanggil
//    hmDraw(cv, mapLv()) dengan HASIL array, padahal hmDraw memanggil lev() sebagai
//    fungsi → TypeError diam-diam → canvas krem kosong. mapDraw harus oper FUNGSI. ──
global.TFS = () => []; // hmDraw butuh TFS() saat lev truthy (zona SnD); di halaman asli ada
check('mapDraw Default oper mapLv (fungsi), bukan mapLv()', src.indexOf('hmDraw(cv,mapLv,dtsEmaLevelLines())') >= 0, true);
check('mapDraw fail-open Futuristik oper mapLv (fungsi)', src.indexOf('hmDraw(cv,mapLv)}') >= 0, true);
check('tidak ada pemanggilan hmDraw(cv,mapLv()) di mapDraw', src.indexOf('hmDraw(cv,mapLv())') < 0, true);
const hmArr = mockCanvas(760, 320);
let threwArr = null;
try { hmDraw(hmArr.cv, [{ n: 'NOW', p: 3610.5, c: '#1c241c', d: 1 }], null); } catch (e) { threwArr = e.message; }
check('hmDraw terima lev array tanpa throw (pengaman)', threwArr, null);
check('hmDraw lev array → garis NOW tergambar', hmArr.calls.stroke.some(s => s.style === '#1c241c'), true);
const hmFn = mockCanvas(760, 320);
hmDraw(hmFn.cv, () => [{ n: 'NOW', p: 3610.5, c: '#1c241c', d: 1 }], null);
check('hmDraw lev fungsi tetap jalan (perilaku lama)', hmFn.calls.stroke.some(s => s.style === '#1c241c'), true);

console.log('\n' + pass + ' lolos, ' + fail + ' gagal');
process.exit(fail ? 1 : 0);
