// Tes denyut volume globe ala Winamp 3 Des 2026 (dts.html).
// dtsGlobeVolPulse diekstrak ASLI dari file: volume bar tutup terakhir vs
// rata-rata 20 bar sebelumnya (TF dasar), di-smoothing 0,25/frame.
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

const dtsGlobeVolPulse = eval('(' + extractFn('dtsGlobeVolPulse').replace(/^function dtsGlobeVolPulse/, 'function') + ')');

function bars(vols, lastComplete) {
  return vols.map(function (v, i) { return { v: v, complete: i < vols.length - 1 || lastComplete !== false }; });
}
function setCandles(vols, lastComplete) {
  global.S = { candles: { M5: { asc: bars(vols, lastComplete) } } };
  global.baseTFKey = function () { return 'M5'; };
}

// ── 1. Tanpa data candle → denyut tetap 1 ──
global.dtsGlobePulse = 1;
global.S = { candles: {} };
global.baseTFKey = function () { return 'M5'; };
check('tanpa candle → pulse 1', dtsGlobeVolPulse(), 1);
check('tanpa candle → state tetap 1', global.dtsGlobePulse, 1);

// ── 2. Volume 3x rata-rata → membal naik ke 1,5 (smoothing 0,25) ──
global.dtsGlobePulse = 1;
setCandles([100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 300]);
check('vol 3x avg → pulse 1,5', dtsGlobeVolPulse(), 1.5);
// ── 3. Panggilan kedua dengan data sama → mendekati 3 (1,875) ──
check('vol 3x avg lagi → pulse 1,875', dtsGlobeVolPulse(), 1.875);

// ── 4. Volume 0,1x rata-rata → target dijepit 0,3 → pulse 0,825 ──
global.dtsGlobePulse = 1;
setCandles([100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 10]);
check('vol 0,1x avg → pulse 0,825 (target dijepit 0,3)', dtsGlobeVolPulse(), 0.825);

// ── 5. Bar terakhir belum tutup → pakai bar tutup sebelumnya (vol 100 = avg) ──
global.dtsGlobePulse = 1;
setCandles([100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 9999], false);
check('bar berjalan diabaikan → pulse tetap 1', dtsGlobeVolPulse(), 1);

// ── 6. Volume normal (= avg) → pulse tetap 1 ──
global.dtsGlobePulse = 1;
setCandles([100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100]);
check('vol = avg → pulse 1', dtsGlobeVolPulse(), 1);

// ── 7. Wiring di dtsGlobeDraw ──
const drawSrc = extractFn('dtsGlobeDraw');
check('draw memanggil dtsGlobeVolPulse()', drawSrc.indexOf('dtsGlobeVolPulse()') >= 0, true);
check('draw skala radius pakai pulse', drawSrc.indexOf('R * (1 + 0.16 * (pulse - 1))') >= 0, true);
check('draw kecepatan putar pakai pulse (basis 0,011 saat pulse=1)', drawSrc.indexOf('0.011 * (0.7 + 0.3 * pulse)') >= 0, true);
check('draw ukuran node pakai pulse (basis 2,4 saat pulse=1)', drawSrc.indexOf('2.4 * (0.8 + 0.2 * pulse)') >= 0, true);

console.log('\n' + pass + ' lolos, ' + fail + ' gagal');
process.exit(fail ? 1 : 0);
