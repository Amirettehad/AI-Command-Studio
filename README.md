<div dir="rtl">

# AI Command Studio — استودیوی فرمان هوش مصنوعی

**مرکز فرماندهی مدل‌های هوش مصنوعی** — یک PWA موبایل‌اول، دوزبانه (فارسی/انگلیسی با RTL/LTR کامل) برای کشف، اتصال و استفاده از مدل‌های هوش مصنوعی رایگان و تجاری.

توسعه‌دهنده: **امیر اتحاد (Amir Ettehad)** — مشهد، خراسان رضوی — [09358800328](tel:+989358800328) · [واتس‌اپ](https://wa.me/989358800328)

## امکانات

- **کشف مدل‌ها با فهرست زنده**: فهرست مدل‌های رایگان/تجاری مستقیماً از API عمومی OpenRouter و Hugging Face گرفته می‌شود (بدون هیچ دادهٔ ساختگی) و تاریخ راستی‌آزمایی نمایش داده می‌شود.
- **سه لایهٔ مدل**: ۱) اجرای محلی در مرورگر با WebLLM/WebGPU و Transformers.js بدون هیچ کلیدی؛ ۲) مدل‌های رایگان با کلید API؛ ۳) مدل‌های تجاری.
- **دروازهٔ یکپارچه (Provider Adapter)**: ۸ سرویس‌دهندهٔ سازگار با OpenAI — OpenRouter، Groq، Hugging Face Router، Together AI، Fireworks، Cerebras، SiliconFlow، Novita — با تست اتصال واقعی و فعال/اولویت.
- **گفت‌وگوی چندمدلی موازی** با پخش زنده، TTFT، توکن/ثانیه، علامت‌گذاری بهترین پاسخ.
- **استودیوی پرامپت** با نسخه‌بندی خودکار، برچسب، متغیر `{{…}}`، خروجی/ورودی.
- **بهینه‌ساز پرامپت**: تحلیل قاعده‌محورِ آفلاین + بازنویسی واقعی با AI.
- **بنچمارک**: مقیاس‌های واقعی (TTFT/زمان/توکن/هزینه) با جداکردن صریح «امتیاز برآوردی AI».
- **مناظرهٔ مدل‌ها** با دور نقد و اصلاح + حکم داور AI (برچسب‌گذاری‌شده به‌عنوان برآورد).
- **مسیریاب هوشمند قاعده‌محور** با توضیح دلیل (قیمت/زمینه/سرعت/خصوصی).
- **پایش سلامت و مصرف** از درخواست‌های واقعی.
- **تاریخچه + پشتیبان‌گیری کامل** (خروجی JSON بدون کلیدها).
- **PWA**: نصب روی Android/Desktop، پوستهٔ آفلاین با Service Worker، تم تیره/روشن.

## افشای شفاف امنیتی

این برنامه **کاملاً سمت مرورگر** است و سرور ندارد. کلیدهای API فقط روی همین دستگاه ذخیره می‌شوند و مستقیماً به سرویس‌دهندهٔ انتخابی ارسال می‌شوند؛ هیچ کلیدی به سرور دیگری یا لاگی نمی‌رود. اما امنیت در سطح backend امن وجود ندارد — از کلیدهای آزمایشی/رایگان استفاده کنید و سقف هزینه بگذارید.

محدودیت شناخته‌شده: بعضی سرویس‌دهنده‌ها ممکن است فراخوانی مستقیم از مرورگر (CORS) را مسدود کنند؛ دکمهٔ «تست اتصال» در تنظیمات واقعیت را نشان می‌دهد.

## اجرا و استقرار

استاتیک و بدون build؛ روی GitHub Pages مستقر می‌شود:

- آدرس زنده: `https://amirettehad.github.io/AI-Command-Studio/`
- استقرار محلی: `python3 -m http.server 8000` و بازکردن `http://localhost:8000`
- تست‌های صحت: `node tools/check.mjs` (پوشش ترجمه، صحت manifest و SW، سلامت سرویس‌دهنده‌ها)
- تولید آیکن‌ها: `python3 scripts/gen_icons.py` (خالص، بدون وابستگی)

استقرار خودکار با GitHub Actions: `.github/workflows/deploy-pages.yml` (تولید آیکن + فعال‌سازی Pages + انتشار).

## مجوز

MIT — متن کامل در [LICENSE](./LICENSE).

</div>

---

# AI Command Studio (English)

A mobile-first, bilingual (fa/en, full RTL/LTR), installable PWA to discover, connect and use free & paid AI models.

- **Live model discovery**: free/paid lists fetched from OpenRouter's public API and Hugging Face (timestamped, zero fabricated data).
- **Three tiers**: 1) in-browser models via WebLLM (WebGPU) / Transformers.js without keys, 2) free-with-key, 3) paid.
- **Universal gateway**: 8 OpenAI-compatible providers (OpenRouter, Groq, HF Router, Together, Fireworks, Cerebras, SiliconFlow, Novita) with real connection tests.
- **Multi-model parallel chat** with streaming, TTFT, tok/s, best-answer marking.
- **Prompt Studio** (versions/tags/`{{variables}}`), **Optimizer** (rule-based + AI-assisted), **Benchmark** (real metrics, AI score clearly labeled), **Debate** (rebuttal round + AI judge), **Smart Router** (explainable rules), **Monitor** (health + usage), **History + backup**.
- **Security disclosure**: fully client-side; keys stay in this browser and go only to the chosen provider; no backend exists. Some providers may block direct browser calls (CORS) — the Test button shows the truth.

## Deploy / run

- Live: `https://amirettehad.github.io/AI-Command-Studio/`
- Local: `python3 -m http.server 8000` → `http://localhost:8000`
- Integrity checks: `node tools/check.mjs`

Developer: **Amir Ettehad (امیر اتحاد)** — Mashhad, Razavi Khorasan, Iran — 09358800328. License: MIT.
