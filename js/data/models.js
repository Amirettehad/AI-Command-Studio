/* data/models.js — Verified model catalog (three tiers)
   Rule: every entry references its OFFICIAL source. Model IDs and free quotas rotate;
   the app fetches LIVE model lists per provider (GET /models) as ground truth.
   verified = date the entry was last checked against official docs. */

export const PROVIDERS = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    modelsPath: '/models',
    docsUrl: 'https://openrouter.ai/docs',
    keyUrl: 'https://openrouter.ai/settings/keys',
    keyPrefix: 'sk-or-',
    freeNote: { fa: 'مدل‌های «(free)» رایگان‌اند؛ بدون اعتبار ۵۰ درخواست در روز، با ۱۰$ اعتبار ۱۰۰۰ درخواست در روز.', en: '“(free)” models are zero-cost: 50 req/day without credits, 1000/day with $10 credits.' },
    freeModelsUrl: 'https://openrouter.ai/models?max_price=0',
    note: 'openrouter/free routes each request to the best free model available right now.'
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    modelsPath: '/models',
    docsUrl: 'https://console.groq.com/docs/models',
    keyUrl: 'https://console.groq.com/keys',
    keyPrefix: 'gsk_',
    freeNote: { fa: 'لایهٔ رایگان با سقف نرخ بر اساس مدل.', en: 'Free tier with per-model rate limits.' },
    freeModelsUrl: 'https://console.groq.com/docs/models'
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    baseUrl: 'https://api.cerebras.ai/v1',
    modelsPath: '/models',
    docsUrl: 'https://inference-docs.cerebras.ai',
    keyUrl: 'https://cloud.cerebras.ai',
    keyPrefix: 'csk-',
    freeNote: { fa: 'طرح رایگان با سقف روزانه — سریع‌ترین استنتاج wafer-scale.', en: 'Free plan with daily caps — wafer-scale speed.' },
    freeModelsUrl: 'https://inference-docs.cerebras.ai/models'
  },
  {
    id: 'together',
    name: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    modelsPath: '/models',
    docsUrl: 'https://docs.together.ai',
    keyUrl: 'https://api.together.ai/settings/api-keys',
    keyPrefix: 'tgp_',
    freeNote: { fa: 'مدل‌های پسوند ‎-Free رایگان‌اند.', en: 'Models ending in “-Free” are free endpoints.' },
    freeModelsUrl: 'https://www.together.ai/models'
  },
  {
    id: 'huggingface',
    name: 'HF Inference Providers',
    baseUrl: 'https://router.huggingface.co/v1',
    modelsPath: '/models',
    docsUrl: 'https://huggingface.co/docs/inference-providers',
    keyUrl: 'https://huggingface.co/settings/tokens',
    keyPrefix: 'hf_',
    freeNote: { fa: 'اعتبار ماهانهٔ رایگان (Free: 0.10$ / PRO: 2$ در ماه).', en: 'Monthly included credits (Free: $0.10 / PRO: $2 per month).' },
    freeModelsUrl: 'https://huggingface.co/docs/inference-providers/pricing'
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow',
    baseUrl: 'https://api.siliconflow.cn/v1',
    modelsPath: '/models',
    docsUrl: 'https://docs.siliconflow.cn',
    keyUrl: 'https://cloud.siliconflow.cn/account/ak',
    keyPrefix: 'sk-',
    freeNote: { fa: 'چند مدل کاملاً رایگان (پس از تأیید شماره تلفن).', en: 'A few fully free models (after phone verification).' },
    freeModelsUrl: 'https://cloud.siliconflow.cn/models'
  },
  {
    id: 'novita',
    name: 'Novita AI',
    baseUrl: 'https://api.novita.ai/v3/openai',
    modelsPath: '/models',
    docsUrl: 'https://docs.novita.ai/guides/llm-api',
    keyUrl: 'https://novita.ai/dashboard/key',
    keyPrefix: 'sk_',
    freeNote: { fa: 'اعتبار رایگان اولیه هنگام ثبت‌نام.', en: 'Free starter credits on signup.' },
    freeModelsUrl: 'https://novita.ai/models'
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    modelsPath: '/models',
    docsUrl: 'https://docs.fireworks.ai',
    keyUrl: 'https://fireworks.ai/account/api-keys',
    keyPrefix: 'fw_',
    freeNote: { fa: 'اعتبار آزمایشی اولیه؛ سپس پرداخت‌به‌مصرف.', en: 'Trial credits, then pay-as-you-go (no ongoing free tier).' },
    freeModelsUrl: 'https://fireworks.ai/models'
  }
];

export function providerById(id) { return PROVIDERS.find((p) => p.id === id) || null; }

/* ---------- Tier 1: fully local, no key, runs in browser ---------- */
export const LOCAL_MODELS = [
  {
    engine: 'webllm',
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    name: 'Qwen 2.5 0.5B Instruct',
    sizeGB: 0.5, ramGB: 3, license: 'Apache-2.0',
    sourceUrl: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct',
    verified: '2026-12-07',
    note: 'Smallest usable chat model; good for older phones with WebGPU.'
  },
  {
    engine: 'webllm',
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    name: 'Qwen 2.5 1.5B Instruct',
    sizeGB: 1.2, ramGB: 4, license: 'Apache-2.0',
    sourceUrl: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct',
    verified: '2026-12-07'
  },
  {
    engine: 'webllm',
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    name: 'Llama 3.2 1B Instruct',
    sizeGB: 0.9, ramGB: 4, license: 'Llama 3.2 Community',
    sourceUrl: 'https://huggingface.co/meta-llama/Llama-3.2-1B-Instruct',
    verified: '2026-12-07'
  },
  {
    engine: 'webllm',
    id: 'gemma-2-2b-it-q4f16_1-MLC',
    name: 'Gemma 2 2B IT',
    sizeGB: 1.8, ramGB: 5, license: 'Gemma Terms of Use',
    sourceUrl: 'https://huggingface.co/google/gemma-2-2b-it',
    verified: '2026-12-07'
  },
  {
    engine: 'webllm',
    id: 'Phi-3.5-mini-instruct-q4f16_1-MLC',
    name: 'Phi-3.5 Mini Instruct',
    sizeGB: 2.3, ramGB: 6, license: 'MIT',
    sourceUrl: 'https://huggingface.co/microsoft/Phi-3.5-mini-instruct',
    verified: '2026-12-07'
  },
  {
    engine: 'tfjs',
    id: 'onnx-community/Llama-3.2-1B-Instruct-q4f16',
    name: 'Llama 3.2 1B (Transformers.js)',
    sizeGB: 0.9, ramGB: 4, license: 'Llama 3.2 Community',
    sourceUrl: 'https://huggingface.co/onnx-community/Llama-3.2-1B-Instruct-q4f16',
    verified: '2026-12-07'
  },
  {
    engine: 'tfjs',
    id: 'Xenova/distilgpt2',
    name: 'DistilGPT2 (Transformers.js)',
    sizeGB: 0.35, ramGB: 2, license: 'Apache-2.0',
    sourceUrl: 'https://huggingface.co/Xenova/distilgpt2',
    verified: '2026-12-07',
    note: 'Runs on plain WASM — works even without WebGPU, English-only.'
  }
];

/* ---------- Tier 2 & 3: API-based ---------- */
export const CATALOG = [
  {
    provider: 'openrouter', model: 'openrouter/free', tier: 2,
    name: 'OpenRouter Free Auto-Router',
    context: '—', license: 'varies', verified: '2026-12-07',
    sourceUrl: 'https://openrouter.ai/docs/guides/routing/routers/free-router',
    note: { fa: 'هر درخواست را به بهترین مدل رایگانِ همان لحظه می‌فرستد — امن‌ترین انتخاب بدون حفظ شناسه. برای دیدن همهٔ مدل‌های رایگان، «لیست زنده» را بگیرید.', en: 'Routes each request to the best currently-free model. Fetch the live list to see all “(free)” models.' }
  },
  {
    provider: 'groq', model: 'openai/gpt-oss-120b', tier: 2,
    name: 'GPT-OSS 120B', context: '131K', license: 'Apache-2.0', verified: '2026-12-07',
    sourceUrl: 'https://console.groq.com/docs/models',
    note: { fa: 'جایگزین رسمی llama-3.3-70b در Groq؛ بسیار سریع.', en: 'Groq’s replacement for deprecated llama-3.3-70b; very fast.' }
  },
  {
    provider: 'groq', model: 'openai/gpt-oss-20b', tier: 2,
    name: 'GPT-OSS 20B', context: '131K', license: 'Apache-2.0', verified: '2026-12-07',
    sourceUrl: 'https://console.groq.com/docs/models'
  },
  {
    provider: 'cerebras', model: 'gpt-oss-120b', tier: 2,
    name: 'GPT-OSS 120B (Cerebras)', context: '65K', license: 'Apache-2.0', verified: '2026-12-07',
    sourceUrl: 'https://inference-docs.cerebras.ai/models'
  },
  {
    provider: 'cerebras', model: 'qwen-3.8-27b', tier: 2,
    name: 'Qwen 3.8 27B (Cerebras)', context: '64K', license: 'Apache-2.0', verified: '2026-12-07',
    sourceUrl: 'https://inference-docs.cerebras.ai/models'
  },
  {
    provider: 'together', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free', tier: 2,
    name: 'Llama 3.3 70B Turbo (Free)', context: '131K', license: 'Llama 3.3 Community', verified: '2026-12-07',
    sourceUrl: 'https://www.together.ai/models/llama-3-3-70b-free'
  },
  {
    provider: 'huggingface', model: 'deepseek-ai/DeepSeek-V3-0324', tier: 2,
    name: 'DeepSeek V3 (HF Router)', context: '—', license: 'MIT', verified: '2026-12-07',
    sourceUrl: 'https://huggingface.co/docs/inference-providers',
    note: { fa: 'با اعتبار ماهانهٔ رایگان حساب HF قابل استفاده است.', en: 'Usable with HF monthly included credits.' }
  },
  {
    provider: 'siliconflow', model: 'Qwen/Qwen2.5-7B-Instruct', tier: 2,
    name: 'Qwen 2.5 7B (SiliconFlow)', context: '32K', license: 'Apache-2.0', verified: '2026-12-07',
    sourceUrl: 'https://docs.siliconflow.cn',
    note: { fa: 'شناسهٔ دقیق مدل‌های رایگان را از «لیست زنده» بگیرید.', en: 'Fetch the live list for exact free model IDs.' }
  },
  {
    provider: 'novita', model: 'deepseek/deepseek-v3', tier: 2,
    name: 'DeepSeek V3 (Novita)', context: '—', license: 'MIT', verified: '2026-12-07',
    sourceUrl: 'https://docs.novita.ai/guides/llm-api',
    note: { fa: 'با اعتبار رایگان اولیه ثبت‌نام.', en: 'Covered by signup starter credits.' }
  },
  {
    provider: 'openrouter', model: 'openrouter/auto', tier: 3,
    name: 'OpenRouter Auto (paid smart routing)', context: '—', license: 'commercial', verified: '2026-12-07',
    sourceUrl: 'https://openrouter.ai/docs/guides/routing/routers/auto-router',
    note: { fa: 'پولی؛ هر درخواست را به مناسب‌ترین مدل می‌فرستد.', en: 'Paid; routes each request to the best-suited model.' }
  },
  {
    provider: 'fireworks', model: 'accounts/fireworks/models/llama-v3p3-70b-instruct', tier: 3,
    name: 'Llama 3.3 70B (Fireworks)', context: '—', license: 'Llama 3.3 Community', verified: '2026-12-07',
    sourceUrl: 'https://fireworks.ai/models',
    note: { fa: 'شناسه‌های Fireworks با الگوی accounts/fireworks/models/… هستند؛ از لیست زنده تأیید کنید.', en: 'Fireworks IDs follow accounts/fireworks/models/… — verify via live list.' }
  }
];
