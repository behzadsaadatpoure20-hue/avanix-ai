
"use strict";

// ==========================================
// AVANIX AI - SMART HISTORY V2
// ==========================================

const HISTORY_KEY = "avanix_analysis_history";

function getHistory() {
    try {
        const data = JSON.parse(
            localStorage.getItem(HISTORY_KEY) || "[]"
        );

        return Array.isArray(data) ? data : [];

    } catch (error) {
        console.error("History read error:", error);
        return [];
    }
}

function saveAnalysisHistory(data) {

    try {

        const history = getHistory();

        const now = Date.now();

        // جلوگیری از ذخیره گزارش کاملاً تکراری
        const duplicate = history.some(item => {

            const sameCoin =
                item.coin === data.coin;

            const sameTimeframe =
                item.timeframe === data.timeframe;

            const samePrice =
                Number(item.price) === Number(data.price);

            const sameRSI =
                Number(item.rsi) === Number(data.rsi);

            const sameEMA =
                Number(item.ema) === Number(data.ema);

            const recent =
                now - Number(item.id) < 60000;

            return (
                sameCoin &&
                sameTimeframe &&
                samePrice &&
                sameRSI &&
                sameEMA &&
                recent
            );
        });

        if (duplicate) {
            renderHistory();
            return;
        }

        const record = {
            id: now,
            date: new Date().toLocaleString("fa-IR"),
            coin: data.coin || "نامشخص",
            timeframe: data.timeframe || "نامشخص",
            price: data.price ?? 0,
            rsi: data.rsi ?? 0,
            ema: data.ema ?? 0,
            score: data.score ?? 0,
            direction: data.direction || "نامشخص"
        };

        history.unshift(record);

        localStorage.setItem(
            HISTORY_KEY,
            JSON.stringify(history.slice(0, 30))
        );

        renderHistory();

    } catch (error) {

        console.error("History save error:", error);

    }
}

// نمایش امن اطلاعات
function safeText(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function renderHistory() {

    const list = document.getElementById("history-list");
    const count = document.getElementById("history-count");

    if (!list || !count) return;

    const history = getHistory();

    count.textContent =
        "تعداد تحلیل‌ها: " + history.length;

    if (history.length === 0) {

        list.innerHTML =
            "<p>هنوز گزارشی ذخیره نشده است.</p>";

        return;
    }

    list.innerHTML = history.map(item => {

        return `
            <div class="history-item"
                 style="
                    background:#0b130e;
                    border:1px solid #354c3b;
                    border-radius:12px;
                    padding:14px;
                    margin-top:12px;
                    line-height:2;
                 ">

                <strong>
                    ${safeText(item.coin)}
                    -
                    ${safeText(item.timeframe)}
                </strong>

                <div>
                    تاریخ:
                    ${safeText(item.date)}
                </div>

                <div>
                    قیمت:
                    ${safeText(item.price)}
                </div>

                <div>
                    EMA 200:
                    ${safeText(item.ema)}
                </div>

                <div>
                    RSI:
                    ${safeText(item.rsi)}
                </div>

                <div>
                    امتیاز:
                    ${safeText(item.score)}
                    از 100
                </div>

                <div>
                    جهت:
                    ${safeText(item.direction)}
                </div>

            </div>
        `;

    }).join("");

}

// پاک کردن تاریخچه
function clearHistory() {

    const confirmed = confirm(
        "آیا مطمئن هستید که تمام تاریخچه پاک شود؟"
    );

    if (!confirmed) return;

    try {

        localStorage.removeItem(HISTORY_KEY);

        renderHistory();

        alert("تاریخچه پاک شد.");

    } catch (error) {

        console.error(error);

        alert("پاک کردن تاریخچه ناموفق بود.");

    }
}

// اتصال توابع به برنامه
window.saveAnalysisHistory = saveAnalysisHistory;
window.renderHistory = renderHistory;
window.clearHistory = clearHistory;

document.addEventListener(
    "DOMContentLoaded",
    renderHistory
);

console.log("AVANIX History V2 Loaded");
