// Tes tester digit 3 Des 2026 (dts-digit-preview.html).
// Logika inti diekstrak ASLI dari blok <script id="digit-core"> lalu diuji
// pada dataset OANDA yang sama dengan cek sebelumnya (/tmp/xau_m15_5000.json,
// 4.999 bar M15, 17 Sep-3 Des 2026) — harus mereproduksi 3,7 dan 1,6.
const fs = require('fs');
const html = fs.readFileSync('/home/hatch/workspace/github-push/dts_wt4chdog/dts-digit-preview.html', 'utf8');
const m = html.match(/<script id="digit-core">([\s\S]*?)<\/script>/);
if (!m) throw new Error('blok digit-core tidak ketemu');
eval(m[1]);   /* digitAnalyze, digitParseDigits, digitAtrWilder, dst (var/function) */

let pass = 0, fail = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + ' | dapat: ' + JSON.stringify(got) + ' | harap: ' + JSON.stringify(want));
  ok ? pass++ : fail++;
}
function checkClose(name, got, want, tol) {
  const ok = typeof got === 'number' && Math.abs(got - want) <= tol;
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + ' | dapat: ' + got + ' | harap: ' + want + ' ±' + tol);
  ok ? pass++ : fail++;
}

// ── 0. Struktur halaman ──
check('blok digit-core ada', !!m, true);
check('blok digit-ui ada', html.indexOf('<script id="digit-ui">') >= 0, true);
check('input digit default 3,7', html.indexOf('id="inDigits" class="wide" value="3,7"') >= 0, true);
check('label sumber data PAXG Binance bukan OANDA', html.indexOf('PAXG (proxy XAU) — Binance, bukan OANDA') >= 0, true);
check('fetch pakai BIN_HOSTS vision dulu', html.indexOf("'https://data-api.binance.vision', 'https://api.binance.com', 'https://api1.binance.com', 'https://api2.binance.com'") >= 0, true);
check('paginasi mundur pakai endTime', html.indexOf("endTime = chunk[0].t - 1") >= 0, true);
check('cap 5.000 bar', html.indexOf('DIGIT_MAX_BARS = 5000') >= 0, true);
check('tombol Uji ada', html.indexOf('id="btnUji"') >= 0, true);

// ── 1. Util dasar ──
check('parse "1,6"', digitParseDigits('1,6'), [1, 6]);
check('parse "3, 7" (spasi)', digitParseDigits('3, 7'), [3, 7]);
check('parse "10" ditolak', digitParseDigits('10'), null);
check('parse "a,b" ditolak', digitParseDigits('a,b'), null);
check('parse kosong ditolak', digitParseDigits(''), null);
check('round half-even 2.5 -> 2', digitRoundHalfEven(2.5), 2);
check('round half-even 3.5 -> 4', digitRoundHalfEven(3.5), 4);
check('round half-even 0.5 -> 0', digitRoundHalfEven(0.5), 0);
check('round half-even 3663.5 -> 3664', digitRoundHalfEven(3663.5), 3664);
checkClose('erf(0) = 0', digitErf(0), 0, 1e-9);
checkClose('erf(1) ~ 0.8427', digitErf(1), 0.84270079, 1e-6);
checkClose('normSf(1.96) ~ 0.025', digitNormSf(1.96), 0.0249979, 1e-4);
var zt = digitZtest(0.5, 100, 0.4, 100);
checkClose('ztest z ~ 1.42', zt[0], 1.4213, 0.01);
checkClose('ztest p ~ 0.155', zt[1], 0.1552, 0.005);
check('ztest n<5 -> NaN', isNaN(digitZtest(0.5, 4, 0.4, 100)[1]), true);
var qs = digitBhQvalues([0.01, 0.04, 0.03, 0.5]);
checkClose('BH q[0] = 0.04', qs[0], 0.04, 1e-9);
checkClose('BH q[3] = 0.5', qs[3], 0.5, 1e-9);

// ── 2. Dataset OANDA (sama dengan cek Python) ──
const raw = JSON.parse(fs.readFileSync('/tmp/xau_m15_5000.json', 'utf8'));
const cs = raw.candles.slice().sort(function (a, b) { return a.t - b.t; });   /* file tersimpan terbaru-dulu; analisis pakai kronologis */
check('dataset 4.999 bar', cs.length, 4999);
const atr = digitAtrWilder(cs, 14);
const atrVals = atr.filter(function (a) { return a !== null; }).sort(function (a, b) { return a - b; });
const atrMed = atrVals[Math.floor(atrVals.length / 2)];
checkClose('ATR14 median ~ 7.66', atrMed, 7.66, 0.05);

// ── 3. Reproduksi 3,7 (default, MC 2000 biar cepat) ──
const r37 = digitAnalyze(cs, { digits: [3, 7], sideways: 3.0, bounce: 0.75, bars: 6, tolerance: 0.5, mc: 2000 });
check('vonis 3,7 = TIDAK TERBUKTI', r37.verdict, 'TIDAK TERBUKTI');
check('3,7 target n=138 b=113', [r37.target.n, r37.target.b], [138, 113]);
check('3,7 lain n=474 b=396', [r37.other.n, r37.other.b], [474, 396]);
checkClose('3,7 target rate 81.9%', r37.target.rate, 81.9, 0.1);
checkClose('3,7 lain rate 83.5%', r37.other.rate, 83.5, 0.1);
checkClose('3,7 p mentah ~ 0.6464', r37.pRaw, 0.6464, 0.002);
checkClose('3,7 z ~ -0.46', r37.z, -0.46, 0.02);
checkClose('3,7 p Bonferroni = 1.0', r37.pBonf, 1.0, 0.001);
check('3,7 grid 6 sel (2 thr x 3 mult)', r37.grid.length, 6);
checkClose('3,7 kontrol non-sideways selisih +0.5', r37.control.diff, 0.5, 0.15);
checkClose('3,7 kontrol p ~ 0.65', r37.control.p, 0.65, 0.03);
check('3,7 MC pSingle masuk akal (0.5-0.95)', r37.mc.pSingle > 0.5 && r37.mc.pSingle < 0.95, true);
check('3,7 maksud menyebut tidak istimewa', r37.maksud.indexOf('tidak istimewa') >= 0, true);

// ── 4. Reproduksi 1,6 ──
const r16 = digitAnalyze(cs, { digits: [1, 6], sideways: 3.0, bounce: 0.75, bars: 6, tolerance: 0.5, mc: 2000 });
check('vonis 1,6 = TIDAK TERBUKTI', r16.verdict, 'TIDAK TERBUKTI');
check('1,6 target n=123 b=109', [r16.target.n, r16.target.b], [123, 109]);
check('1,6 lain n=489 b=400', [r16.other.n, r16.other.b], [489, 400]);
checkClose('1,6 target rate 88.6%', r16.target.rate, 88.6, 0.1);
checkClose('1,6 lain rate 81.8%', r16.other.rate, 81.8, 0.1);
checkClose('1,6 p mentah ~ 0.0708', r16.pRaw, 0.0708, 0.002);
checkClose('1,6 p Bonferroni ~ 0.708', r16.pBonf, 0.708, 0.01);
check('1,6 digit 1: n=72 rate 88.9%', [r16.rows[1].n, Math.round(r16.rows[1].rate * 10) / 10], [72, 88.9]);
check('1,6 digit 6: n=51 rate 88.2%', [r16.rows[6].n, Math.round(r16.rows[6].rate * 10) / 10], [51, 88.2]);
check('1,6 semua q BH > 0.05', r16.rows.every(function (r) { return r.q > 0.05; }), true);
checkClose('1,6 kontrol non-sideways selisih -0.3', r16.control.diff, -0.3, 0.15);
check('1,6 MC pPair masuk akal (0.4-0.8)', r16.mc.pPair > 0.4 && r16.mc.pPair < 0.8, true);

// ── 5. Kasus tepi ──
const rFew = digitAnalyze(cs.slice(0, 50), { digits: [3, 7], sideways: 3.0, bounce: 0.75, bars: 6, tolerance: 0.5, mc: 100 });
check('data < 100 bar -> BELUM BISA DISIMPULKAN', rFew.verdict, 'BELUM BISA DISIMPULKAN');
const r05 = digitAnalyze(cs, { digits: [0, 5], sideways: 3.0, bounce: 1.0, bars: 6, tolerance: 0.5, mc: 500 });
check('digit 0,5 bounce 1.0 jalan (vonis string)', ['TERBUKTI', 'TIDAK TERBUKTI', 'BELUM BISA DISIMPULKAN'].indexOf(r05.verdict) >= 0, true);
check('digit 0,5 grid tetap 6 sel saat B=1.0', r05.grid.length, 6);

console.log('\n' + pass + ' lolos, ' + fail + ' gagal');
process.exit(fail ? 1 : 0);
