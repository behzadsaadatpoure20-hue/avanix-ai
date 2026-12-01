
"use strict";

// ==========================================
// AVANIX AI - SMART SIGNAL ENGINE CONNECTED
// ==========================================

let selectedMarket = "Spot";
let mainChart = null;
let rsiChart = null;
let macdChart = null;

const coinPairs = {
  BTC: "XBTUSD",
  ETH: "ETHUSD",
  SOL: "SOLUSD",
  XRP: "XRPUSD",
  ADA: "ADAUSD",
  DOGE: "DOGEUSD",
  BNB: "BNBUSD",
  LINK: "LINKUSD",
  AVAX: "AVAXUSD",
  TRX: "TRXUSD"
};

function getElement(id) {
  return document.getElementById(id);
}

function setStatus(message) {
  const element = getElement("market-status");
  if (element) element.textContent = message;
}

function formatPrice(value) {
  return Number(value).toLocaleString("en-US", {
    maximumFractionDigits: 8
  });
}

function selectMarket(market) {
  selectedMarket = market;
  setStatus("بازار انتخابی: " + market);
}

function getInterval(timeframe) {
  const intervals = {
    "1m": 1,
    "5m": 5,
    "15m": 15,
    "30m": 30,
    "1h": 60,
    "4h": 240,
    "1d": 1440
  };

  return intervals[timeframe] || 15;
}

// ==========================================
// دریافت کندل از Kraken
// ==========================================

async function getCandles(symbol, timeframe) {
  const pair = coinPairs[symbol];

  if (!pair) {
    throw new Error("نماد ارز پشتیبانی نمی‌شود.");
  }

  const url =
    "https://api.kraken.com/0/public/OHLC?pair=" +
    pair +
    "&interval=" +
    getInterval(timeframe);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("ارتباط با Kraken برقرار نشد.");
  }

  const json = await response.json();

  if (json.error && json.error.length > 0) {
    throw new Error(json.error.join(", "));
  }

  const key = Object.keys(json.result).find(
    item => item !== "last"
  );

  if (!key) {
    throw new Error("داده کندل پیدا نشد.");
  }

  const candles = json.result[key]
    .slice(0, -1)
    .map(item => ({
      time: Number(item[0]),
      open: Number(item[1]),
      high: Number(item[2]),
      low: Number(item[3]),
      close: Number(item[4]),
      volume: Number(item[6])
    }));

  if (candles.length < 205) {
    throw new Error("تعداد کندل‌ها کافی نیست.");
  }

  return candles;
}

// ==========================================
// EMA
// ==========================================

function calculateEMA(prices, period) {
  const multiplier = 2 / (period + 1);
  let current = prices[0];

  return prices.map((price, index) => {
    if (index > 0) {
      current =
        (price - current) * multiplier + current;
    }

    return current;
  });
}

// ==========================================
// RSI
// ==========================================

function calculateRSI(prices, period = 14) {
  const result = Array(prices.length).fill(null);

  if (prices.length <= period) return result;

  let gain = 0;
  let loss = 0;

  for (let i = 1; i <= period; i++) {
    const change = prices[i] - prices[i - 1];
    gain += Math.max(change, 0);
    loss += Math.max(-change, 0);
  }

  let averageGain = gain / period;
  let averageLoss = loss / period;

  result[period] = averageLoss === 0
    ? 100
    : 100 - 100 / (1 + averageGain / averageLoss);

  for (let i = period + 1; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];

    averageGain =
      (averageGain * (period - 1) +
        Math.max(change, 0)) / period;

    averageLoss =
      (averageLoss * (period - 1) +
        Math.max(-change, 0)) / period;

    result[i] = averageLoss === 0
      ? 100
      : 100 - 100 / (1 + averageGain / averageLoss);
  }

  return result;
}

// ==========================================
// MACD
// ==========================================

function calculateMACD(prices) {
  const fast = calculateEMA(prices, 12);
  const slow = calculateEMA(prices, 26);

  const line = prices.map(
    (price, index) => fast[index] - slow[index]
  );

  const signal = calculateEMA(line, 9);

  const histogram = line.map(
    (value, index) => value - signal[index]
  );

  return { line, signal, histogram };
}

// ==========================================
// ATR
// ==========================================

function calculateATR(candles, period = 14) {
  const ranges = [];

  for (let i = 1; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    ranges.push(Math.max(
      current.high - current.low,
      Math.abs(current.high - previous.close),
      Math.abs(current.low - previous.close)
    ));
  }

  const recent = ranges.slice(-period);

  return recent.reduce(
    (sum, value) => sum + value, 0
  ) / recent.length;
}

// ==========================================
// حمایت و مقاومت
// ==========================================

function findLevels(candles, price) {
  const recent = candles.slice(-40);

  const supports = recent
    .map(candle => candle.low)
    .filter(value => value < price);

  const resistances = recent
    .map(candle => candle.high)
    .filter(value => value > price);

  return {
    support: supports.length
      ? Math.max(...supports)
      : price,

    resistance: resistances.length
      ? Math.min(...resistances)
      : price
  };
}

// ==========================================
// موتور جدید سیگنال‌دهی
// ==========================================

function getEngineResult(price, ema, rsi, macd, atr) {

  if (typeof window.calculateSignalEngine !== "function") {
    throw new Error(
      "موتور signal-engine.js بارگذاری نشده است."
    );
  }

  const last = macd.line.length - 1;

  return window.calculateSignalEngine({
    price: price,
    ema: ema,
    rsi: rsi,
    macd: macd.line[last],
    signal: macd.signal[last],
    atr: atr
  });
}

// ==========================================
// نمایش موتور سیگنال در پنل
// ==========================================

function renderSignalPanel(data) {

  const panel = getElement("smart-signal-panel");

  if (!panel) return;

  const scoreElement = getElement("signal-score");
  const statusElement = getElement("signal-status");
  const directionElement = getElement("signal-direction");
  const reasonsElement = getElement("signal-reasons");

  if (!scoreElement || !statusElement ||
      !directionElement || !reasonsElement) {
    return;
  }

  let color = "#d6b44b";

  if (data.direction === "صعودی") {
    color = "#16834d";
  } else if (data.direction === "نزولی") {
    color = "#d64545";
  }

  statusElement.innerHTML =
    "<h3 style='color:" + color + "'>" +
    "وضعیت موتور: " + data.status +
    "</h3>";

  scoreElement.innerHTML =
    "<h2 style='color:" + color + "'>" +
    data.score + " از 100" +
    "</h2>" +
    "<div style='height:12px;background:#26382c;" +
    "border-radius:20px;overflow:hidden'>" +
    "<div style='height:100%;width:" +
    data.score + "%;background:" + color + "'></div>" +
    "</div>";

  directionElement.innerHTML =
    "<p>جهت غالب: " + data.direction + "</p>" +
    "<p>قدرت شرایط: " + data.strength + "</p>" +
    "<p>امتیاز صعودی: " + data.bullish + "</p>" +
    "<p>امتیاز نزولی: " + data.bearish + "</p>" +
    "<p>نوسان ATR: " +
    (data.atrPercent ?? "--") + "%</p>";

  reasonsElement.innerHTML =
    "<h3>دلایل تصمیم موتور</h3>" +
    "<ul style='line-height:2'>" +
    data.reasons.map(reason =>
      "<li>" + reason + "</li>"
    ).join("") +
    "</ul>";
}

// ==========================================
// سناریوی فرضی آموزشی
// ==========================================

function createScenario(price, ema, rsi, macd, atr, candles) {

  const last = macd.line.length - 1;

  const bullish =
    price > ema &&
    rsi > 50 &&
    macd.line[last] > macd.signal[last];

  const bearish =
    price < ema &&
    rsi < 50 &&
    macd.line[last] < macd.signal[last];

  if (!bullish && !bearish) {
    return { direction: "none" };
  }

  const levels = findLevels(candles, price);

  let stop;
  let target1;
  let target2;
  let target3;

  if (bullish) {
    stop = Math.min(
      price - atr * 1.5,
      levels.support - atr * 0.2
    );

    const risk = price - stop;

    target1 = price + risk;
    target2 = price + risk * 2;
    target3 = price + risk * 3;

  } else {
    stop = Math.max(
      price + atr * 1.5,
      levels.resistance + atr * 0.2
    );

    const risk = stop - price;

    target1 = price - risk;
    target2 = price - risk * 2;
    target3 = price - risk * 3;
  }

  return {
    direction: bullish ? "long" : "short",
    entry: price,
    stop,
    target1,
    target2,
    target3,
    support: levels.support,
    resistance: levels.resistance
  };
}

function scenarioHTML(plan) {

  if (plan.direction === "none") {
    return `
      <div style="padding:14px;background:#25251c;
        border-radius:10px;margin-top:15px">
        <h3 style="color:#d6b44b">سناریوساز AVANIX</h3>
        <p>شرایط اندیکاتورها هم‌جهت نیستند.</p>
        <p>سناریوی فرضی صادر نشد.</p>
      </div>
    `;
  }

  return `
    <div style="padding:14px;background:#10271d;
      border-radius:10px;margin-top:15px">
      <h3 style="color:#d6b44b">
        سناریوی ${plan.direction === "long" ? "صعودی" : "نزولی"} فرضی
      </h3>
      <p>قیمت مرجع: ${formatPrice(plan.entry)}</p>
      <p>حد توقف فرضی: ${formatPrice(plan.stop)}</p>
      <p>سطح فرضی اول: ${formatPrice(plan.target1)}</p>
      <p>سطح فرضی دوم: ${formatPrice(plan.target2)}</p>
      <p>سطح فرضی سوم: ${formatPrice(plan.target3)}</p>
      <p>حمایت: ${formatPrice(plan.support)}</p>
      <p>مقاومت: ${formatPrice(plan.resistance)}</p>
      <small>صرفاً برای آموزش و شبیه‌سازی؛ نه توصیه معامله.</small>
    </div>
  `;
}

// ==========================================
// رسم نمودارها
// ==========================================

function drawCharts(candles, ema, rsi, macd) {

  if (!window.LightweightCharts) {
    throw new Error("کتابخانه نمودار بارگذاری نشده است.");
  }

  const candleElement = getElement("chart");
  const rsiElement = getElement("rsi-chart");
  const macdElement = getElement("macd-chart");

  if (!candleElement || !rsiElement || !macdElement) {
    throw new Error("محل نمایش نمودارها پیدا نشد.");
  }

  if (mainChart) mainChart.remove();
  if (rsiChart) rsiChart.remove();
  if (macdChart) macdChart.remove();

  mainChart = LightweightCharts.createChart(
    candleElement,
    {
      width: candleElement.clientWidth,
      height: 350,
      layout: {
        background: { color: "#0b130e" },
        textColor: "#d6b44b"
      }
    }
  );

  const candleSeries = mainChart.addSeries(
    LightweightCharts.CandlestickSeries,
    {
      upColor: "#16834d",
      downColor: "#d64545",
      wickUpColor: "#16834d",
      wickDownColor: "#d64545",
      borderUpColor: "#16834d",
      borderDownColor: "#d64545"
    }
  );

  candleSeries.setData(candles.map(c => ({
    time: c.time,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close
  })));

  const emaSeries = mainChart.addSeries(
    LightweightCharts.LineSeries,
    {
      color: "#d6b44b",
      lineWidth: 2
    }
  );

  emaSeries.setData(candles.map((c, i) => ({
    time: c.time,
    value: ema[i]
  })));

  mainChart.timeScale().fitContent();

  rsiChart = LightweightCharts.createChart(
    rsiElement,
    {
      width: rsiElement.clientWidth,
      height: 220,
      layout: {
        background: { color: "#0b130e" },
        textColor: "#d6b44b"
      }
    }
  );

  const rsiSeries = rsiChart.addSeries(
    LightweightCharts.LineSeries,
    {
      color: "#42b7d5",
      lineWidth: 2
    }
  );

  rsiSeries.setData(candles.map((c, i) => ({
    time: c.time,
    value: rsi[i]
  })).filter(item => item.value !== null));

  rsiChart.timeScale().fitContent();

  macdChart = LightweightCharts.createChart(
    macdElement,
    {
      width: macdElement.clientWidth,
      height: 250,
      layout: {
        background: { color: "#0b130e" },
        textColor: "#d6b44b"
      }
    }
  );

  const macdSeries = macdChart.addSeries(
    LightweightCharts.LineSeries,
    {
      color: "#42b7d5",
      lineWidth: 2
    }
  );

  const signalSeries = macdChart.addSeries(
    LightweightCharts.LineSeries,
    {
      color: "#d6b44b",
      lineWidth: 2
    }
  );

  const histogramSeries = macdChart.addSeries(
    LightweightCharts.HistogramSeries,
    {}
  );

  macdSeries.setData(candles.map((c, i) => ({
    time: c.time,
    value: macd.line[i]
  })));

  signalSeries.setData(candles.map((c, i) => ({
    time: c.time,
    value: macd.signal[i]
  })));

  histogramSeries.setData(candles.map((c, i) => ({
    time: c.time,
    value: macd.histogram[i]
  })));

  macdChart.timeScale().fitContent();
}

// ==========================================
// تاریخچه
// ==========================================

function saveAnalysisHistory(data) {

  try {
    const key = "avanix_analysis_history";

    const history = JSON.parse(
      localStorage.getItem(key) || "[]"
    );

    history.unshift({
      id: Date.now(),
      date: new Date().toLocaleString("fa-IR"),
      coin: data.coin,
      timeframe: data.timeframe,
      price: data.price,
      rsi: data.rsi,
      ema: data.ema,
      score: data.score,
      direction: data.direction
    });

    localStorage.setItem(
      key,
      JSON.stringify(history.slice(0, 30))
    );

    if (typeof window.renderHistory === "function") {
      window.renderHistory();
    }

  } catch (error) {
    console.error("History error:", error);
  }
}

// ==========================================
// تحلیل اصلی
// ==========================================

async function analyze() {

  const result = getElement("result");
  const alertPanel = getElement("alert-panel");

  if (!result || !alertPanel) {
    alert("بخش نتیجه تحلیل در HTML پیدا نشد.");
    return;
  }

  const coin = getElement("coin").value
    .trim()
    .toUpperCase()
    .replace(/USDT$/, "");

  const timeframe = getElement("timeframe").value;

  if (!coinPairs[coin]) {
    result.textContent = "نماد ارز پشتیبانی نمی‌شود.";
    return;
  }

  result.textContent = "در حال دریافت اطلاعات...";
  alertPanel.textContent = "در حال بررسی اندیکاتورها...";
  setStatus("در حال تحلیل " + coin + "...");

  try {

    const candles = await getCandles(coin, timeframe);
    const closes = candles.map(c => c.close);

    const emaArray = calculateEMA(closes, 200);
    const rsiArray = calculateRSI(closes, 14);
    const macd = calculateMACD(closes);

    const lastIndex = candles.length - 1;

    const price = closes[lastIndex];
    const ema = emaArray[lastIndex];
    const rsi = rsiArray[lastIndex];
    const atr = calculateATR(candles);

    const macdValue = macd.line[lastIndex];
    const signalValue = macd.signal[lastIndex];

    if (!Number.isFinite(rsi)) {
      throw new Error("مقدار RSI معتبر نیست.");
    }

    // رسم نمودارها
    drawCharts(candles, emaArray, rsiArray, macd);

    // اجرای موتور مستقل
    const engine = getEngineResult(
      price,
      ema,
      rsi,
      macd,
      atr
    );

    // نمایش پنل جدید
    renderSignalPanel(engine);

    // سناریوی فرضی
    const plan = createScenario(
      price,
      ema,
      rsi,
      macd,
      atr,
      candles
    );

    const trend =
      price > ema ? "صعودی" :
      price < ema ? "نزولی" :
      "خنثی";

    alertPanel.innerHTML = `
      <h3 style="color:#d6b44b">
        هشدار هوشمند AVANIX
      </h3>
      <p>وضعیت موتور: ${engine.status}</p>
      <p>جهت غالب: ${engine.direction}</p>
      <p>امتیاز: ${engine.score} از 100</p>
      <p>RSI: ${rsi.toFixed(2)}</p>
      <p>MACD: ${
        macdValue > signalValue
          ? "بالاتر از سیگنال"
          : "پایین‌تر از سیگنال"
      }</p>
    `;

    result.innerHTML = `
      <h3>گزارش هوشمند AVANIX AI</h3>
      <p>ارز: ${coin}</p>
      <p>بازار داده: Kraken Spot</p>
      <p>حالت انتخابی برنامه: ${selectedMarket}</p>
      <p>تایم‌فریم: ${timeframe}</p>
      <hr>
      <h2>$${formatPrice(price)}</h2>
      <p>EMA 200: ${formatPrice(ema)}</p>
      <p>RSI 14: ${rsi.toFixed(2)}</p>
      <p>ATR 14: ${formatPrice(atr)}</p>
      <p>روند بازار: ${trend}</p>
      <hr>
      <h3>تحلیل MACD</h3>
      <p>MACD: ${formatPrice(macdValue)}</p>
      <p>Signal: ${formatPrice(signalValue)}</p>
      ${scenarioHTML(plan)}
      <hr>
      <small>
        این گزارش آموزشی و آزمایشی است.
        امتیاز موتور احتمال موفقیت نیست و توصیه معامله محسوب نمی‌شود.
      </small>
    `;

    saveAnalysisHistory({
      coin,
      timeframe,
      price,
      rsi,
      ema,
      score: engine.score,
      direction: engine.direction
    });

    setStatus("تحلیل " + coin + " با موفقیت انجام شد.");

  } catch (error) {

    console.error("AVANIX ERROR:", error);

    result.textContent = "خطا: " + error.message;
    alertPanel.textContent = "دریافت اطلاعات ناموفق بود.";

    setStatus("خطا در تحلیل بازار");
  }
}

// ==========================================
// اتصال به HTML
// ==========================================

window.analyze = analyze;
window.selectMarket = selectMarket;
window.saveAnalysisHistory = saveAnalysisHistory;

document.addEventListener("DOMContentLoaded", function () {

  const analyzeButton = document.querySelector(
    'button[onclick="analyze()"]'
  );

  if (analyzeButton) {
    analyzeButton.addEventListener("click", analyze);
  }

  setStatus("AVANIX AI آماده تحلیل است.");
});
