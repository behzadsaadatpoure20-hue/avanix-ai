
"use strict";

// ==========================================
// AVANIX AI - BACKTEST ENGINE V1
// Historical educational simulation
// ==========================================

function calculateBacktest(candles, settings = {}) {

    const initialBalance = Number(
        settings.initialBalance || 10000
    );

    const feePercent = Number(
        settings.feePercent || 0.1
    );

    const period = Number(
        settings.period || 200
    );

    if (!Array.isArray(candles) || candles.length <= period + 2) {
        return {
            success: false,
            message: "تعداد کندل‌ها برای بک‌تست کافی نیست."
        };
    }

    const closes = candles.map(c =>
        Number(c.close)
    );

    if (closes.some(v => !Number.isFinite(v) || v <= 0)) {
        return {
            success: false,
            message: "اطلاعات قیمت نامعتبر است."
        };
    }

    // محاسبه EMA
    function calculateEMA(values, length) {

        const multiplier = 2 / (length + 1);

        let ema = values[0];

        const result = [];

        values.forEach((value, index) => {

            if (index === 0) {
                ema = value;
            } else {
                ema =
                    (value - ema) * multiplier + ema;
            }

            result.push(ema);
        });

        return result;
    }

    // محاسبه RSI
    function calculateRSI(values, length = 14) {

        const result = Array(values.length).fill(null);

        if (values.length <= length) {
            return result;
        }

        let gain = 0;
        let loss = 0;

        for (let i = 1; i <= length; i++) {

            const change = values[i] - values[i - 1];

            if (change > 0) gain += change;
            else loss += Math.abs(change);
        }

        let avgGain = gain / length;
        let avgLoss = loss / length;

        function getRSI(g, l) {

            if (l === 0) return 100;

            const rs = g / l;

            return 100 - (100 / (1 + rs));
        }

        result[length] = getRSI(avgGain, avgLoss);

        for (let i = length + 1; i < values.length; i++) {

            const change = values[i] - values[i - 1];

            const currentGain = Math.max(change, 0);
            const currentLoss = Math.max(-change, 0);

            avgGain =
                ((avgGain * (length - 1)) + currentGain) / length;

            avgLoss =
                ((avgLoss * (length - 1)) + currentLoss) / length;

            result[i] = getRSI(avgGain, avgLoss);
        }

        return result;
    }

    // EMA 200 و RSI 14
    const ema = calculateEMA(closes, period);
    const rsi = calculateRSI(closes, 14);

    let balance = initialBalance;

    let position = null;

    let completed = 0;
    let wins = 0;
    let losses = 0;

    const trades = [];

    // بررسی تاریخی با قواعد ساده و ثابت
    for (let i = period + 1; i < closes.length; i++) {

        const price = closes[i];

        const previousPrice = closes[i - 1];

        if (rsi[i] === null) continue;

        // خروج از موقعیت شبیه‌سازی‌شده
        if (position !== null) {

            const changePercent =
                ((price - position.entry) /
                position.entry) * 100;

            const reverse =
                position.direction === "LONG"
                    ? price < ema[i] || rsi[i] < 45
                    : price > ema[i] || rsi[i] > 55;

            if (reverse || i === closes.length - 1) {

                const gross =
                    position.direction === "LONG"
                        ? (price - position.entry) /
                          position.entry
                        : (position.entry - price) /
                          position.entry;

                const netPercent =
                    (gross * 100) - (feePercent * 2);

                const pnl =
                    balance * (netPercent / 100) * 0.01;

                balance += pnl;

                completed++;

                if (netPercent > 0) wins++;
                else losses++;

                trades.push({
                    direction: position.direction,
                    entry: position.entry,
                    exit: price,
                    resultPercent: Number(
                        netPercent.toFixed(3)
                    ),
                    educational: true
                });

                position = null;
            }

            continue;
        }

        // شرایط آزمایشی ورود
        const bullish =
            price > ema[i] &&
            rsi[i] > 50 &&
            price > previousPrice;

        const bearish =
            price < ema[i] &&
            rsi[i] < 50 &&
            price < previousPrice;

        if (bullish) {

            position = {
                direction: "LONG",
                entry: price
            };

        } else if (bearish) {

            position = {
                direction: "SHORT",
                entry: price
            };
        }
    }

    const winRate =
        completed > 0
            ? (wins / completed) * 100
            : 0;

    const totalReturn =
        ((balance - initialBalance) /
        initialBalance) * 100;

    return {

        success: true,

        initialBalance: initialBalance,

        finalBalance: Number(
            balance.toFixed(2)
        ),

        totalReturn: Number(
            totalReturn.toFixed(2)
        ),

        totalTrades: completed,

        winningTrades: wins,

        losingTrades: losses,

        winRate: Number(
            winRate.toFixed(2)
        ),

        trades: trades,

        notice:
            "نتایج فرضی و آموزشی هستند؛ هزینه‌ها و لغزش قیمت ممکن است کامل منعکس نشده باشند."
    };
}

window.calculateBacktest = calculateBacktest;

console.log("AVANIX Backtest Engine Loaded");
