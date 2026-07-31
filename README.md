<div align="center">

<img src="assets/banner.png" alt="کدفا" width="100%" />

# کدفا — CodeFa 💜

**ایجنت کدنویسی فارسی روی موبایل — مثل Cursor، اما توی جیبت**

[![Build & Test](https://github.com/nikzadcr-cmyk/codefa/actions/workflows/build.yml/badge.svg)](https://github.com/nikzadcr-cmyk/codefa/actions/workflows/build.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-7C5CFF.svg)](LICENSE)
[![Expo](https://img.shields.io/badge/Expo-57-1B2440.svg)](https://expo.dev)

</div>

---

## ✨ کدفا چیست؟

کدفا یک اپ موبایل (اندروید/iOS/وب) است که یک **ایجنت کدنویسی واقعی** را روی گوشی‌ات می‌آورد:

- 🤖 **ایجنت مثل Cursor** — فقط چت نیست؛ فایل می‌سازد، کد را ویرایش می‌کند و توی ترمینال اجرا می‌کند (حلقهٔ ابزار تا پایان کار)
- 🌍 **۱۹ سرویس هوش مصنوعی** — OpenAI, Anthropic Claude (API نیتیو), Google Gemini, DeepSeek, xAI, Groq, Mistral, Together, Fireworks, Perplexity, Hugging Face, Cohere, Cerebras, SambaNova, Cloudflare, Ollama/LM Studio (لوکال) و endpoint سفارشی
- 🔍 **تشخیص خودکار سرویس** از روی شکل کلید API با چسباندن
- 📡 **دریافت مدل‌ها از خود API** + جستجو و انتخاب با یک لمس + نمایش سقف کانتکست و قابلیت‌ها (ابزار/بینایی)
- 💻 **ترمینال همه‌کاره** — شل داخلی (ls, cat, echo, mkdir, rm, cp...) که ایجنت و تو **هر دو** از آن استفاده می‌کنید + ترمینال **SSH واقعی** به سرورت
- 📁 **فایل‌سیستم و ویرایشگر** — مرورگر فایل، ویرایشگر با هایلایت کد، پیش‌نمایش رنگی
- 🇮🇷 **کاملاً فارسی** — رابط راست‌به‌چپ، پاسخ‌های فارسی، فونت وزیرمتن روی وب
- 📡 **استریم زندهٔ پاسخ** — حرف‌به‌حرف مثل Cursor

## 🚀 شروع سریع (تست روی گوشی — ۲ دقیقه)

```bash
git clone https://github.com/nikzadcr-cmyk/codefa.git
cd codefa
npm install
npx expo start
```

سپس اپ **Expo Go** را روی گوشی نصب کن ([اندروید](https://play.google.com/store/apps/details?id=host.exp.exponent) / [iOS](https://apps.apple.com/app/expo-go/id982107779)) و **QR کد** را اسکن کن. تمام! 🎉

> در اپ: تب **تنظیمات** → پرووایدر و کلید API را وارد کن → «تست اتصال» → برو تب **گفتگو** و بگو: «یه صفحه فرود بساز»

## 🌐 تست روی وب (GitHub Pages)

هر پوش به `main` به‌صورت خودکار:
1. تایپ‌ها را بررسی می‌کند ✅
2. نسخهٔ وب را می‌سازد 🏗
3. روی **GitHub Pages** منتشر می‌کند: `https://nikzadcr-cmyk.github.io/codefa`

> اگر اسم ریپو را عوض کردی، مقدار `experiments.baseUrl` در `app.json` را هم به `/نام-ریپو` تغییر بده.

## 🔐 ترمینال SSH واقعی

شل داخلی برای کارهای فایلی کافی است، ولی برای ترمینال *واقعی* لینوکس، پل را روی سرورت اجرا کن:

```bash
cd server
npm install
node ssh-bridge.js        # روی پورت ۸۷۸۷
```

بعد در اپ: **ترمینال → SSH** → آدرس پل `ws://IP-SERVER:8787` + مشخصات SSH → اتصال.
برای امنیت روی اینترنت، پل را پشت `wss` (مثل cloudflared یا nginx) بگذار. راه گم‌نشدن: [Termux](https://termux.dev) روی خود گوشی هم می‌تواند این پل را اجرا کند!

## 🧱 ساختار پروژه

```
codefa/
├── app/                    # صفحه‌ها (expo-router)
│   └── (tabs)/             # گفتگو، فایل‌ها، ترمینال، تنظیمات
├── src/
│   ├── agent/              # کلاینت API با استریم SSE + ابزارهای ایجنت
│   ├── terminal/           # موتور شل داخلی + کلاینت SSH (WebSocket)
│   ├── state/              # zustand: چت (حلقهٔ ایجنت)، تنظیمات، شل
│   ├── lib/                # فایل‌سیستم مجازی + ذخیرهٔ امن کلید
│   └── components/         # مارک‌داون، بلاک کد رنگی، ...
├── server/                 # پل SSH (ws → ssh2)
└── .github/workflows/      # CI: تایپ‌چک + بیلد وب + Pages
```

## 🗺 رودمپ

- [ ] دیف‌ویو (نمایش تغییرات مثل Cursor)
- [ ] اجرای کد JS/Node درون اپ (sandbox)
- [ ] اتصال مستقیم به ریپوی گیت‌هاب (کلون/پوش)
- [ ] حالت صوتی فارسی
- [ ] انتشار APK با EAS Build

## 🤝 مشارکت

ایشو و پول‌ریکویست خوش‌آمد! قبل از پوش، `npx tsc --noEmit` را سبز بگیر (CI هم چک می‌کند).

## 📄 مجوز

[MIT](LICENSE) — آزاد برای استفاده، تغییر و انتشار.
