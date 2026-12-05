//+------------------------------------------------------------------+
//|                                          DTS_E6_MultiPair.mq5      |
//|  E6 Zona TP2 CAPPED — SATU EA untuk SEMUA pair tervalidasi:        |
//|  BTCUSD + VOL_88/20/10 + STORM_200/500, BOOM_100/200, CRASH_100/200|
//|  (10 simbol). Dipasang di SATU chart M15 mana pun — chart hanya    |
//|  jadi "rumah", EA trading semua simbol di daftar input.            |
//|                                                                    |
//|  MESIN = E6 dari DTS_AllTechniques.mq5 v1.03, VERBATIM per simbol:  |
//|  zona M15 (512 bar), rebuild tiap pergantian hari UTC, entry LIMIT |
//|  di sentuhan zona SETELAH close M15 (cek bust-close berlaku),      |
//|  SL INTRABAR batas bust +-0,25xATR M15, TP 2R, TIME exit 12 bar,   |
//|  maks 1 posisi per simbol, cap 1 trade/hari UTC PER SIMBOL.        |
//|                                                                    |
//|  LEVEL BULAT per keluarga simbol (ini satu-satunya yang beda):     |
//|   - BTCUSD: step 1% harga, jendela +-6,65% harga, jarak min        |
//|     0,35xATR M15 — persis backtest e6-btcforex-backtest.py +       |
//|     paper-e6-btc.js (BTC LOLOS rapuh, PF 1,72/1,50 spread $70).    |
//|   - VOL/BCS: step 2,0xATR H1, jendela 12,0xATR H1, jarak min $1,0   |
//|     — persis EA v1.03 yang SUDAH LIVE di demo sejak 4 Des 2026.    |
//|     (Step $25 XAU tidak dipakai: << gap 0,4xATR H1 (ribuan poin)   |
//|     sehingga semua level bulat nempel jadi satu cluster.)          |
//|   - Selain itu: fallback $25 / +- $150 (tak terjangkau daftar      |
//|     default — jaga-jaga bila Dody tambah simbol XAU sendiri).      |
//|                                                                    |
//|  RISIKO: 1% balance per trade PER SIMBOL (RiskPercent), MaxLot 1,0.|
//|  Bila 10 simbol fill di hari yang sama, risiko hari itu s.d. 10%  |
//|  balance (cap harian per simbol, bukan per akun).                  |
//|                                                                    |
//|  PENTING SEBELUM ATTACH: copot EA lama DTS_AllTechniques (magic    |
//|  20261204) dari chart VOL_88/20/10 — kalau tidak, VOL ditrading    |
//|  DUA EA sekaligus (magic beda = posisi dobel, risiko 2x di VOL).   |
//|  Magic EA ini BARU: 20261205, jadi posisi/order EA lama tidak      |
//|  disentuh EA ini (dan sebaliknya).                                 |
//|                                                                    |
//|  CARA PAKAI: compile di MetaEditor (F7) -> attach ke SATU chart    |
//|  M15 (mis. BTCUSD M15) -> atur daftar simbol + lot -> izinkan      |
//|  Algo Trading. Simbol harus ada di Market Watch + punya histori    |
//|  M15 512+ bar (MT5 unduh otomatis; rebuild pertama bisa lapor      |
//|  "data kurang" lalu coba lagi tiap bar baru). MT5 build 2340+.     |
//+------------------------------------------------------------------+
#property copyright "Desatura Trading System"
#property link      "https://desatura.github.io/dts_wt4chdog/dts.html"
#property version   "1.00"
#property description "DTS E6 Zona TP2 CAPPED multi-pair: BTC + VOL + Boom/Crash/Storm (10 simbol)"
#include <Trade\Trade.mqh>

//--- konstanta umum
#define MAGIC        20261205   // BARU — beda dari EA lama 20261204
#define DTS_SPREAD   0.32       // spread acuan backtest ($/trade XAUUSD)

enum ENUM_DTS_LOT_MODE { DTS_LOT_FIXED = 0, DTS_LOT_RISK_PCT = 1 };

input group "=== SIMBOL (pisah koma) ===";
input string InpSymbols = "BTCUSD,VOL_88,VOL_20,VOL_10,STORM_200,STORM_500,BOOM_100,BOOM_200,CRASH_100,CRASH_200";

input group "=== LOT & MONEY MANAGEMENT (per trade, per simbol) ===";
input ENUM_DTS_LOT_MODE LotMode   = DTS_LOT_RISK_PCT; // Mode lot: Fixed Lot / Risk % per trade
input double        FixedLot      = 0.01;  // Lot tetap (bila Mode=Fixed Lot)
input double        RiskPercent   = 1.0;   // Risiko % dari balance per trade (bila Mode=Risk %)
input double        MaxLot        = 1.0;   // Lot maksimum per posisi

CTrade trade;

//+------------------------------------------------------------------+
//| Helper generik (verbatim dari DTS_AllTechniques.mq5 v1.03)       |
//+------------------------------------------------------------------+
double NormSym(double p, string sym)
{
   int d = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   return NormalizeDouble(p, d);
}

// True Range bar i (rates SERIES, [0] = bar terbaru; bar sebelumnya = i+1)
double TrueRange(const MqlRates &r[], int i)
{
   int n = ArraySize(r);
   if(i + 1 >= n) return (r[i].high - r[i].low);
   double tr1 = r[i].high - r[i].low;
   double tr2 = MathAbs(r[i].high - r[i + 1].close);
   double tr3 = MathAbs(r[i].low - r[i + 1].close);
   return MathMax(tr1, MathMax(tr2, tr3));
}

// ATR SMA-14 dari True Range. rates: ArraySetAsSeries true;
// shift 1 = bar tutup terakhir.
double AtrSMA(const MqlRates &r[], int shift, int period = 14)
{
   int n = ArraySize(r);
   if(shift + period >= n) return 0;
   double s = 0;
   for(int i = shift; i < shift + period; i++) s += TrueRange(r, i);
   return s / period;
}

// Bar baru? last = waktu bar terakhir yang diproses (0 = belum ada)
bool IsNewBar(string sym, ENUM_TIMEFRAMES tf, datetime &last)
{
   datetime t = iTime(sym, tf, 0);
   if(t == 0) return false;
   if(t != last) { last = t; return true; }
   return false;
}

// Tanggal UTC (YYYY-MM-DD) dari waktu GMT — dipakai cap harian
string UtcDay(datetime t)
{
   MqlDateTime st;
   TimeToStruct(t, st);
   return StringFormat("%04d-%02d-%02d", st.year, st.mon, st.day);
}
string UtcDayNow() { return UtcDay(TimeGMT()); }

//--- Lot: Fixed atau Risk % dari jarak SL (simbol apa pun)
double CalcLot(double entryPx, double slPx, string sym)
{
   double dist = MathAbs(entryPx - slPx);
   double lot = 0;
   if(LotMode == DTS_LOT_FIXED)
   {
      lot = FixedLot;
   }
   else
   {
      double riskMoney = AccountInfoDouble(ACCOUNT_BALANCE) * RiskPercent / 100.0;
      double tickVal = SymbolInfoDouble(sym, SYMBOL_TRADE_TICK_VALUE);
      double tickSize = SymbolInfoDouble(sym, SYMBOL_TRADE_TICK_SIZE);
      if(tickSize <= 0 || tickVal <= 0 || dist <= 0) return 0;
      lot = riskMoney / ((dist / tickSize) * tickVal);
   }
   double step = SymbolInfoDouble(sym, SYMBOL_VOLUME_STEP);
   double vmin = SymbolInfoDouble(sym, SYMBOL_VOLUME_MIN);
   double vmax = SymbolInfoDouble(sym, SYMBOL_VOLUME_MAX);
   if(step > 0) lot = MathFloor(lot / step) * step;
   if(lot < vmin) lot = vmin;
   if(lot > vmax) lot = vmax;
   if(lot > MaxLot) lot = MaxLot;
   return NormalizeDouble(lot, 2);
}

//--- Posisi / order milik EA ini (magic + simbol)
int CountMyPositions(string sym, double &profit)
{
   profit = 0;
   int n = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != sym) continue;
      if(PositionGetInteger(POSITION_MAGIC) != MAGIC) continue;
      n++;
      profit += PositionGetDouble(POSITION_PROFIT);
   }
   return n;
}

bool HasMyPosition(string sym)
{
   double p = 0;
   return CountMyPositions(sym, p) > 0;
}

ulong MyPositionTicket(string sym)
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != sym) continue;
      if(PositionGetInteger(POSITION_MAGIC) != MAGIC) continue;
      return tk;
   }
   return 0;
}

int CountMyPendings(string sym)
{
   int n = 0;
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong tk = OrderGetTicket(i);
      if(tk == 0) continue;
      if(OrderGetString(ORDER_SYMBOL) != sym) continue;
      if(OrderGetInteger(ORDER_MAGIC) != MAGIC) continue;
      n++;
   }
   return n;
}

void DeleteMyPendings(string sym)
{
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong tk = OrderGetTicket(i);
      if(tk == 0) continue;
      if(OrderGetString(ORDER_SYMBOL) != sym) continue;
      if(OrderGetInteger(ORDER_MAGIC) != MAGIC) continue;
      trade.OrderDelete(tk);
   }
}

void CloseMyPosition(string sym)
{
   ulong tk = MyPositionTicket(sym);
   if(tk != 0) trade.PositionClose(tk);
}

//+------------------------------------------------------------------+
//| E6 ZONA TP2 CAPPED — mesin verbatim v1.03, dijadikan per-simbol  |
//| (state tiap simbol hidup di struct E6SymState; logika per simbol  |
//| IDENTIK dengan EA single-symbol: rebuild, bust, limit, TIME).    |
//+------------------------------------------------------------------+
#define E6_WIN      512    // jendela zona (bar M15)
#define E6_REBUILD  96     // kadensi rebuild (bar M15 = 24 jam)
#define E6_FWD      12     // TIME exit (bar M15 setelah entry)
#define E6_TOL_ATR  0.25   // tol = 0,25 x ATR14 M15 (SMA)
#define E6_GAP_MIN  3.0    // gap cluster minimum ($)
#define E6_GAP_ATR  0.4    // gap cluster = max(3,0; 0,4 x ATR14 H1)
#define E6_ROUND    25.0   // level bulat $25 (fallback XAU)
#define E6_ROUND_W  150.0  // level bulat dalam +- $150 dari px (fallback XAU)
#define E6_DIST_MIN 1.0    // jarak zona minimum dari px ($; VOL/BCS + fallback)
#define E6_DIST_ATR 8.0    // jarak zona maksimum (x ATR14 H1)
#define E6_MAXPEND  30     // maks pending order zona per rebuild

struct E6Zone
{
   double lv;      // level zona (mean cluster)
   double tol;     // toleransi bust (dibekukan saat rebuild)
   int    dir;     // +1 BUY (lv<px), -1 SELL (lv>px)
   ulong  ticket;  // ticket pending order (0 = belum dipasang)
};

struct E6SymState
{
   string   sym;
   E6Zone   zones[];
   string   rebuildDay;   // hari UTC rebuild terakhir
   string   lastFillDay;  // hari UTC fill terakhir (cap harian)
   datetime entryBar;     // waktu bar M15 saat fill
   bool     hasPos;       // posisi E6 sedang terbuka
   datetime lastBarM15;   // bar M15 terakhir diproses
   string   note;         // status tampil di chart
};

E6SymState g_e6[];

bool E6IsVolBcs(string symU)
{
   return (StringFind(symU, "VOL_88") >= 0 || StringFind(symU, "VOL_20") >= 0 || StringFind(symU, "VOL_10") >= 0 ||
           StringFind(symU, "STORM_200") >= 0 || StringFind(symU, "STORM_500") >= 0 ||
           StringFind(symU, "BOOM_100") >= 0 || StringFind(symU, "BOOM_200") >= 0 ||
           StringFind(symU, "CRASH_100") >= 0 || StringFind(symU, "CRASH_200") >= 0);
}

void E6_Reset(int idx)
{
   ArrayResize(g_e6[idx].zones, 0);
   g_e6[idx].rebuildDay = "";
   g_e6[idx].lastFillDay = "";
   g_e6[idx].entryBar = 0;
   g_e6[idx].hasPos = false;
   g_e6[idx].note = "menunggu bar tutup";
}

// Kumpulkan nilai zona: swing 3/3 + ekstrem struktural + level bulat
void E6_BuildZones(int idx)
{
   string sym = g_e6[idx].sym;
   ArrayResize(g_e6[idx].zones, 0);
   DeleteMyPendings(sym);
   MqlRates m15[];
   int n = CopyRates(sym, PERIOD_M15, 0, E6_WIN + 2, m15);
   if(n < E6_WIN + 1) { g_e6[idx].note = "E6: data M15 kurang dari 512 bar"; return; }
   ArraySetAsSeries(m15, true); // [0] berjalan, [1..512] = 512 bar tutup
   double px = m15[1].close;
   double atrM15 = AtrSMA(m15, 1, 14);
   MqlRates h1[];
   int nh = CopyRates(sym, PERIOD_H1, 0, 30, h1);
   if(nh < 15) { g_e6[idx].note = "E6: data H1 kurang"; return; }
   ArraySetAsSeries(h1, true);
   double atrH1 = AtrSMA(h1, 1, 14);
   if(atrM15 <= 0 || atrH1 <= 0) { g_e6[idx].note = "E6: ATR tidak valid"; return; }
   double tol = E6_TOL_ATR * atrM15;
   double gap = MathMax(E6_GAP_MIN, E6_GAP_ATR * atrH1);

   //--- kumpulkan nilai (swing high/low + ekstrem + level bulat)
   double vals[];
   ArrayResize(vals, 0);
   // swing 3/3 di jendela [1..512] (indeks series: bar tutup)
   for(int i = 4; i <= E6_WIN - 3; i++)
   {
      bool sh = true, sl = true;
      for(int k = 1; k <= 3; k++)
      {
         if(m15[i].high <= m15[i - k].high || m15[i].high <= m15[i + k].high) sh = false;
         if(m15[i].low  >= m15[i - k].low  || m15[i].low  >= m15[i + k].low)  sl = false;
      }
      if(sh) { int s = ArraySize(vals); ArrayResize(vals, s + 1); vals[s] = m15[i].high; }
      if(sl) { int s = ArraySize(vals); ArrayResize(vals, s + 1); vals[s] = m15[i].low; }
   }
   // ekstrem struktural: max high / min low 300 & 50 bar terakhir jendela
   double hi300 = m15[1].high, lo300 = m15[1].low, hi50 = m15[1].high, lo50 = m15[1].low;
   for(int i = 1; i <= 300 && i <= E6_WIN; i++) { hi300 = MathMax(hi300, m15[i].high); lo300 = MathMin(lo300, m15[i].low); }
   for(int i = 1; i <= 50 && i <= E6_WIN; i++)  { hi50 = MathMax(hi50, m15[i].high);  lo50 = MathMin(lo50, m15[i].low); }
   double extra[4] = {hi300, hi50, lo300, lo50};
   for(int i = 0; i < 4; i++) { int s = ArraySize(vals); ArrayResize(vals, s + 1); vals[s] = extra[i]; }
   // level bulat — skala per keluarga simbol (lihat header):
   // BTC: step 1% harga, jendela +-6,65% (backtest + paper runner).
   // VOL/BCS: step 2x ATR H1, jendela 12x ATR H1 (EA v1.03 live).
   // Selain itu: $25 / +- $150 (fallback XAU).
   string sU = sym; StringToUpper(sU);
   double roundStep, roundW, minD;
   if(StringFind(sU, "BTC") >= 0)
   {
      roundStep = 0.01 * px;
      roundW = 0.0665 * px;
      minD = 0.35 * atrM15;
   }
   else if(E6IsVolBcs(sU))
   {
      roundStep = 2.0 * atrH1;
      roundW = 12.0 * atrH1;
      minD = E6_DIST_MIN;
   }
   else
   {
      roundStep = E6_ROUND;
      roundW = E6_ROUND_W;
      minD = E6_DIST_MIN;
   }
   double v = MathFloor(MathFloor(px - roundW) / roundStep) * roundStep;
   double vmax = MathFloor(px + roundW);
   while(v < vmax)
   {
      int s = ArraySize(vals); ArrayResize(vals, s + 1); vals[s] = v;
      v += roundStep;
   }
   //--- cluster: urutkan, grup bila selisih ke nilai sebelumnya <= gap
   ArraySort(vals);
   int nz = 0;
   int start = 0;
   for(int i = 1; i <= ArraySize(vals); i++)
   {
      bool cut = (i == ArraySize(vals)) || (vals[i] - vals[i - 1] > gap);
      if(!cut) continue;
      // grup = vals[start..i-1]
      double sum = 0;
      for(int j = start; j < i; j++) sum += vals[j];
      double lv = sum / (i - start);
      double dist = MathAbs(lv - px);
      if(dist >= minD && dist <= E6_DIST_ATR * atrH1 && tol >= DTS_SPREAD)
      {
         ArrayResize(g_e6[idx].zones, nz + 1);
         g_e6[idx].zones[nz].lv = NormSym(lv, sym);
         g_e6[idx].zones[nz].tol = tol;
         g_e6[idx].zones[nz].dir = (lv < px) ? +1 : -1;
         g_e6[idx].zones[nz].ticket = 0;
         nz++;
      }
      start = i;
   }
   g_e6[idx].rebuildDay = UtcDayNow();
   Print("DTS E6 MultiPair [", sym, "]: rebuild zona ", g_e6[idx].rebuildDay, " | armed=", nz,
         " | ATR M15=", DoubleToString(atrM15, 2),
         " ATR H1=", DoubleToString(atrH1, 2),
         " tol=", DoubleToString(tol, 2));
}

// Cari zona tersentuh bar tutup terakhir; pasang limit utk yg terdekat dgn open
void E6_OnNewM15(int idx)
{
   string sym = g_e6[idx].sym;
   //--- rebuild tiap pergantian hari UTC
   if(g_e6[idx].rebuildDay != UtcDayNow()) E6_BuildZones(idx);
   if(ArraySize(g_e6[idx].zones) == 0) return;
   MqlRates m15[];
   if(CopyRates(sym, PERIOD_M15, 0, 3, m15) != 3) return;
   ArraySetAsSeries(m15, true); // [1] = bar tutup terakhir
   double o = m15[1].open, h = m15[1].high, l = m15[1].low, c = m15[1].close;
   // gap > 4 jam antar bar -> blokir fill baru bar ini
   if(m15[1].time - m15[2].time > 4 * 3600) return;
   //--- cek bust utk zona yg sudah punya pending (batalkan bila bust)
   for(int i = ArraySize(g_e6[idx].zones) - 1; i >= 0; i--)
   {
      if(g_e6[idx].zones[i].ticket == 0) continue;
      bool touched = (l <= g_e6[idx].zones[i].lv && g_e6[idx].zones[i].lv <= h);
      if(!touched) continue;
      bool bust = (g_e6[idx].zones[i].dir > 0) ? (c < g_e6[idx].zones[i].lv - g_e6[idx].zones[i].tol)
                                               : (c > g_e6[idx].zones[i].lv + g_e6[idx].zones[i].tol);
      if(bust)
      {
         trade.OrderDelete(g_e6[idx].zones[i].ticket);
         ArrayRemove(g_e6[idx].zones, i, 1);
      }
   }
   if(g_e6[idx].hasPos) return; // 1 posisi per simbol
   if(g_e6[idx].lastFillDay == UtcDayNow()) return; // cap harian per simbol
   //--- cari zona tersentuh tanpa pending, terdekat dgn open (maks 1/bar)
   int best = -1;
   double bestD = 0;
   for(int i = 0; i < ArraySize(g_e6[idx].zones); i++)
   {
      if(g_e6[idx].zones[i].ticket != 0) continue;
      double lv = g_e6[idx].zones[i].lv;
      if(!(l <= lv && lv <= h)) continue;
      bool bust = (g_e6[idx].zones[i].dir > 0) ? (c < lv - g_e6[idx].zones[i].tol)
                                               : (c > lv + g_e6[idx].zones[i].tol);
      if(bust) { ArrayRemove(g_e6[idx].zones, i, 1); i--; continue; } // zona dibuang
      double d = MathAbs(lv - o);
      if(best < 0 || d < bestD) { best = i; bestD = d; }
   }
   if(best < 0) return;
   double lv = g_e6[idx].zones[best].lv;
   double tol = g_e6[idx].zones[best].tol;
   double sl = (g_e6[idx].zones[best].dir > 0) ? NormSym(lv - tol, sym) : NormSym(lv + tol, sym);
   double tp = (g_e6[idx].zones[best].dir > 0) ? NormSym(lv + 2.0 * tol, sym) : NormSym(lv - 2.0 * tol, sym);
   double lot = CalcLot(lv, sl, sym);
   if(lot <= 0) return;
   bool ok = false;
   if(g_e6[idx].zones[best].dir > 0)
      ok = trade.BuyLimit(lot, lv, sym, sl, tp, 0, 0, "DTS-E6-BUY");
   else
      ok = trade.SellLimit(lot, lv, sym, sl, tp, 0, 0, "DTS-E6-SELL");
   if(ok)
   {
      g_e6[idx].zones[best].ticket = trade.ResultOrder();
      g_e6[idx].note = "E6: limit dipasang di " + DoubleToString(lv, 2)
             + ((g_e6[idx].zones[best].dir > 0) ? " BUY" : " SELL")
             + " SL " + DoubleToString(sl, 2) + " TP " + DoubleToString(tp, 2);
   }
}

// Kelola posisi E6: deteksi fill, cap harian, TIME exit 12 bar
void E6_Manage(int idx)
{
   string sym = g_e6[idx].sym;
   bool has = HasMyPosition(sym);
   if(has && !g_e6[idx].hasPos)
   {
      // fill baru terdeteksi
      g_e6[idx].hasPos = true;
      g_e6[idx].entryBar = iTime(sym, PERIOD_M15, 0);
      g_e6[idx].lastFillDay = UtcDayNow();
      // hapus zona yg terisi (ticket posisi = ticket order limit yg terisi);
      // capped: batalkan juga pending zona lain (cap 1 trade/hari)
      ulong tk = MyPositionTicket(sym);
      double entryPx = 0;
      if(tk != 0 && PositionSelectByTicket(tk)) entryPx = PositionGetDouble(POSITION_PRICE_OPEN);
      for(int i = ArraySize(g_e6[idx].zones) - 1; i >= 0; i--)
      {
         bool isFilled = (g_e6[idx].zones[i].ticket != 0 && g_e6[idx].zones[i].ticket == tk);
         if(isFilled) { ArrayRemove(g_e6[idx].zones, i, 1); continue; }
         if(g_e6[idx].zones[i].ticket != 0)
         {
            trade.OrderDelete(g_e6[idx].zones[i].ticket);
            g_e6[idx].zones[i].ticket = 0;
         }
      }
      g_e6[idx].note = "E6: posisi terbuka @ " + DoubleToString(entryPx, 2);
      Print("DTS E6 MultiPair [", sym, "]: fill @ ", DoubleToString(entryPx, 2), " hari UTC ", g_e6[idx].lastFillDay);
   }
   if(!has && g_e6[idx].hasPos)
   {
      g_e6[idx].hasPos = false;
      g_e6[idx].entryBar = 0;
      g_e6[idx].note = "E6: posisi tutup (SL/TP/TIME) - menunggu zona berikut";
   }
   if(!has) return;
   // TIME exit: 12 bar M15 tutup sejak bar entry -> tutup di market
   datetime lastClosed = iTime(sym, PERIOD_M15, 1);
   if(g_e6[idx].entryBar > 0 && lastClosed > 0 && (lastClosed - g_e6[idx].entryBar) >= E6_FWD * 900)
   {
      CloseMyPosition(sym);
      g_e6[idx].note = "E6: TIME exit 12 bar";
      Print("DTS E6 MultiPair [", sym, "]: TIME exit 12 bar M15");
   }
}

void E6_Tick()
{
   for(int i = 0; i < ArraySize(g_e6); i++)
   {
      if(IsNewBar(g_e6[i].sym, PERIOD_M15, g_e6[i].lastBarM15)) E6_OnNewM15(i);
      E6_Manage(i);
   }
}

//+------------------------------------------------------------------+
//| Init / Tick / Comment                                            |
//+------------------------------------------------------------------+
int OnInit()
{
   trade.SetExpertMagicNumber(MAGIC);
   trade.SetDeviationInPoints(50);
   //--- parse daftar simbol
   string parts[];
   int np = StringSplit(InpSymbols, ',', parts);
   ArrayResize(g_e6, 0);
   for(int i = 0; i < np; i++)
   {
      string s = parts[i];
      StringTrimLeft(s);
      StringTrimRight(s);
      if(s == "") continue;
      // tolak VOL_80 (feed broker rusak, harga negatif)
      string sU = s; StringToUpper(sU);
      if(StringFind(sU, "VOL_80") >= 0)
      {
         Print("DTS E6 MultiPair: ", s, " DITOLAK (VOL_80 feed rusak) - dilewati.");
         continue;
      }
      if(!SymbolSelect(s, true))
      {
         Print("DTS E6 MultiPair: ", s, " tidak tersedia di broker - dilewati.");
         continue;
      }
      int k = ArraySize(g_e6);
      ArrayResize(g_e6, k + 1);
      g_e6[k].sym = s;
      g_e6[k].rebuildDay = "";
      g_e6[k].lastFillDay = "";
      g_e6[k].entryBar = 0;
      g_e6[k].hasPos = false;
      g_e6[k].lastBarM15 = iTime(s, PERIOD_M15, 0);
      g_e6[k].note = "menunggu bar tutup";
   }
   if(ArraySize(g_e6) == 0)
   {
      Print("DTS E6 MultiPair: tidak ada simbol valid - EA berhenti.");
      return(INIT_FAILED);
   }
   //--- rebuild awal semua simbol (yang datanya belum cukup akan
   //--- coba lagi tiap bar baru, karena rebuildDay baru diset bila sukses)
   for(int i = 0; i < ArraySize(g_e6); i++) E6_BuildZones(i);
   Print("==================================================");
   Print("DTS E6 MultiPair v1.00 | E6 Zona TP2 CAPPED | Magic ", IntegerToString(MAGIC));
   Print("Simbol (", IntegerToString(ArraySize(g_e6)), "): ", InpSymbols);
   Print("Lot: ", (LotMode == DTS_LOT_FIXED) ? ("Fixed " + DoubleToString(FixedLot, 2)) : ("Risk " + DoubleToString(RiskPercent, 1) + "%/trade/simbol"),
         " | MaxLot ", DoubleToString(MaxLot, 2),
         " | Cap 1 trade/hari UTC per simbol | TIME exit 12 bar M15");
   Print("INGAT: copot EA lama (magic 20261204) dari chart VOL_88/20/10 sebelum live.");
   Print("==================================================");
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   Comment("");
}

void OnTick()
{
   E6_Tick();
   UpdateComment();
}

void UpdateComment()
{
   string txt = "DTS E6 MultiPair  |  " + _Symbol + " (chart rumah)  |  " + TimeToString(TimeCurrent(), TIME_MINUTES) + "\n"
      + "E6 Zona TP2 CAPPED | Magic " + IntegerToString(MAGIC)
      + " | Risk " + DoubleToString(RiskPercent, 1) + "%/trade/simbol | MaxLot " + DoubleToString(MaxLot, 2) + "\n";
   for(int i = 0; i < ArraySize(g_e6); i++)
   {
      double profit = 0;
      int nPos = CountMyPositions(g_e6[i].sym, profit);
      int nPen = CountMyPendings(g_e6[i].sym);
      txt += g_e6[i].sym + ": armed " + IntegerToString(ArraySize(g_e6[i].zones))
         + " | Posisi " + IntegerToString(nPos) + " | Pending " + IntegerToString(nPen)
         + " | Profit $" + DoubleToString(profit, 2) + " | " + g_e6[i].note + "\n";
   }
   Comment(txt);
}
//+------------------------------------------------------------------+
