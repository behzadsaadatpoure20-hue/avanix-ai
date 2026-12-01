
"use strict";

// ==========================================
// AVANIX AI - LONG / SHORT ENGINE V2
// Educational simulation only
// ==========================================

function calculateSignalEngine(data) {

    const price = Number(data.price);
    const ema = Number(data.ema);
    const rsi = Number(data.rsi);
    const macd = Number(data.macd);
    const signal = Number(data.signal);
    const atr = Number(data.atr);

    let bullish = 0;
    let bearish = 0;
    const reasons = [];

    const valid =
        Number.isFinite(price) &&
        Number.isFinite(ema) &&
        Number.isFinite(rsi) &&
        Number.isFinite(macd) &&
        Number.isFinite(signal) &&
        Number.isFinite(atr) &&
        price > 0 &&
        ema > 0 &&
        rsi >= 0 &&
        rsi <= 100 &&
        atr > 0;

    if (!valid) {
        const invalid = {
            status: "اطلاعات ناکافی",
            direction: "نامشخص",
            score: 0,
            bullish: 0,
            bearish: 0,
            strength: "نامعتبر",
            reasons: ["داده‌های ورودی ناقص هستند."],
            position: null,
            educational: true
        };

        renderPosition(invalid);
        return invalid;
    }

    // EMA 200
    if (price > ema) {
        bullish += 30;
        reasons.push("قیمت بالاتر از EMA 200 است.");
    } else if (price < ema) {
        bearish += 30;
        reasons.push("قیمت پایین‌تر از EMA 200 است.");
    }

    // RSI
    if (rsi >= 60 && rsi < 75) {
        bullish += 20;
        reasons.push("RSI متمایل به صعود است.");
    } else if (rsi > 50 && rsi < 60) {
        bullish += 12;
        reasons.push("RSI تمایل ملایم صعودی دارد.");
    } else if (rsi <= 40 && rsi > 25) {
        bearish += 20;
        reasons.push("RSI متمایل به نزول است.");
    } else if (rsi < 50 && rsi > 40) {
        bearish += 12;
        reasons.push("RSI تمایل ملایم نزولی دارد.");
    } else {
        reasons.push("RSI تأیید کافی نمی‌دهد.");
    }

    // MACD
    if (macd > signal) {
        bullish += 25;
        reasons.push("MACD بالاتر از خط سیگنال است.");
    } else if (macd < signal) {
        bearish += 25;
        reasons.push("MACD پایین‌تر از خط سیگنال است.");
    }

    // ATR
    const atrPercent = (atr / price) * 100;

    if (atrPercent > 5) {
        reasons.push("نوسان بازار زیاد است.");
    } else if (atrPercent < 0.2) {
        reasons.push("نوسان بازار پایین است.");
    } else {
        reasons.push("نوسان بازار در محدوده میانی است.");
    }

    const score = Math.max(bullish, bearish);
    const difference = Math.abs(bullish - bearish);

    let direction = "خنثی";
    let strength = "ضعیف";
    let status = "انتظار";

    if (bullish > bearish) {
        direction = "صعودی";
    } else if (bearish > bullish) {
        direction = "نزولی";
    }

    if (score >= 80) {
        strength = "قوی";
    } else if (score >= 65) {
        strength = "نسبتاً مناسب";
    } else if (score >= 45) {
        strength = "متوسط";
    }

    // فقط شرایط دارای امتیاز و اختلاف کافی
    // سناریوی فرضی تولید می‌کنند.
    if (difference >= 20 && score >= 65) {
        status = direction;
    }

    let position = null;

    // LONG فرضی
    if (status === "صعودی") {

        const risk = atr * 1.5;

        position = {
            type: "LONG",
            entry: price,
            stopLoss: price - risk,
            target1: price + risk,
            target2: price + (risk * 2),
            riskReward1: "1:1",
            riskReward2: "1:2"
        };

    }

    // SHORT فرضی
    else if (status === "نزولی") {

        const risk = atr * 1.5;

        position = {
            type: "SHORT",
            entry: price,
            stopLoss: price + risk,
            target1: price - risk,
            target2: price - (risk * 2),
            riskReward1: "1:1",
            riskReward2: "1:2"
        };

    }

    const result = {
        status,
        direction,
        score,
        bullish,
        bearish,
        strength,
        atrPercent: Number(atrPercent.toFixed(2)),
        reasons,
        position,
        educational: true
    };

    renderPosition(result);

    return result;
}


// ==========================================
// نمایش سناریوی پوزیشن فرضی
// ==========================================

function formatPrice(value) {

    if (!Number.isFinite(value)) return "---";

    return value.toLocaleString("en-US", {
        maximumFractionDigits: 8
    });
}

function renderPosition(result) {

    const statusBox =
        document.getElementById("position-status");

    const detailsBox =
        document.getElementById("position-details");

    if (!statusBox || !detailsBox) return;

    if (!result.position) {

        statusBox.textContent =
            "فعلاً شرایط کافی برای ساخت سناریوی LONG یا SHORT وجود ندارد.";

        detailsBox.innerHTML =
            "<p>وضعیت فعلی: WAIT</p>";

        return;
    }

    const p = result.position;

    statusBox.textContent =
        p.type === "LONG"
            ? "سناریوی فرضی LONG شناسایی شد."
            : "سناریوی فرضی SHORT شناسایی شد.";

    detailsBox.innerHTML = `
        <div class="position-row">
            <strong>نوع پوزیشن:</strong>
            ${p.type}
        </div>

        <div class="position-row">
            <strong>قیمت ورود فرضی:</strong>
            ${formatPrice(p.entry)}
        </div>

        <div class="position-row">
            <strong>حد ضرر فرضی:</strong>
            ${formatPrice(p.stopLoss)}
        </div>

        <div class="position-row">
            <strong>هدف اول:</strong>
            ${formatPrice(p.target1)}
        </div>

        <div class="position-row">
            <strong>هدف دوم:</strong>
            ${formatPrice(p.target2)}
        </div>

        <div class="position-row">
            <strong>نسبت هدف اول:</strong>
            ${p.riskReward1}
        </div>

        <div class="position-row">
            <strong>نسبت هدف دوم:</strong>
            ${p.riskReward2}
        </div>
    `;
}


// اتصال به برنامه اصلی
window.calculateSignalEngine = calculateSignalEngine;
window.renderPosition = renderPosition;

console.log("AVANIX LONG/SHORT Engine Loaded");
