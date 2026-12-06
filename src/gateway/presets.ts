import type { ProviderPreset } from './types';

/*
 * Provider presets. Base URLs and free-tier facts verified on 2026-12-06
 * against official docs and the live provider model APIs. Free-tier rosters
 * rotate frequently — the app therefore always fetches the live /models list
 * and records `lastChecked` per model instead of trusting this file.
 */

export const PRESETS: ProviderPreset[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    kind: 'cloud',
    tier: 'free-key',
    baseUrl: 'https://openrouter.ai/api/v1',
    docsUrl: 'https://openrouter.ai/docs',
    signupUrl: 'https://openrouter.ai/settings/keys',
    freeTierNote: 'Public /models list; model IDs ending in ":free" cost $0. Free models rotate frequently.',
    freeTierNoteFa: 'فهرست مدل‌ها عمومی است؛ مدل‌هایی که شناسه‌شان به «:free» ختم می‌شود رایگان‌اند و مرتباً تغییر می‌کنند.',
    limitsNote: 'Free tier: ~20 req/min, ~50 req/day (higher with purchased credits).',
    limitsNoteFa: 'پلن رایگان: حدود ۲۰ درخواست در دقیقه و ۵۰ درخواست در روز (با خرید اعتبار بیشتر می‌شود).',
    supportsCors: true,
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://openrouter.ai/settings/keys'
  },
  {
    id: 'groq',
    name: 'Groq',
    kind: 'cloud',
    tier: 'free-key',
    baseUrl: 'https://api.groq.com/openai/v1',
    docsUrl: 'https://console.groq.com/docs',
    signupUrl: 'https://console.groq.com',
    freeTierNote: 'Free plan, no card. Free chat models (as of Dec 2026): gpt-oss-120b, gpt-oss-20b, qwen3.8-27b — roster changes; check console.',
    freeTierNoteFa: 'پلن رایگان بدون کارت. مدل‌های متنی رایگان (تا آذر ۱۴۰۵): gpt-oss-120b، gpt-oss-20b، qwen3.8-27b — فهرست تغییر می‌کند؛ کنسول را ببینید.',
    limitsNote: 'Free tier: ~30 req/min, ~1k req/day, ~200k tokens/day per model.',
    limitsNoteFa: 'پلن رایگان: حدود ۳۰ درخواست در دقیقه، ۱۰۰۰ درخواست در روز و ۲۰۰ هزار توکن در روز برای هر مدل.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://console.groq.com/keys'
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    kind: 'cloud',
    tier: 'free-key',
    baseUrl: 'https://api.cerebras.ai/v1',
    docsUrl: 'https://inference-docs.cerebras.ai',
    signupUrl: 'https://cloud.cerebras.ai',
    freeTierNote: 'Free tier with generous daily token limits; roster and caps change — verify in console.',
    freeTierNoteFa: 'پلن رایگان با سقف روزانه قابل توجه؛ فهرست مدل‌ها و سقف‌ها تغییر می‌کند — در کنسول بررسی کنید.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://cloud.cerebras.ai'
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    kind: 'cloud',
    tier: 'free-key',
    baseUrl: 'https://api.mistral.ai/v1',
    docsUrl: 'https://docs.mistral.ai',
    signupUrl: 'https://console.mistral.ai',
    freeTierNote: 'Free "Experiment" plan with rate limits; conditions may change — verify in console.',
    freeTierNoteFa: 'پلن رایگان «Experiment» با محدودیت نرخ؛ شرایط ممکن است تغییر کند — در کنسول بررسی کنید.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://console.mistral.ai/api-keys'
  },
  {
    id: 'gemini',
    name: 'Google Gemini API',
    kind: 'cloud',
    tier: 'free-key',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    docsUrl: 'https://ai.google.dev/gemini-api/docs/openai',
    signupUrl: 'https://aistudio.google.com/apikey',
    freeTierNote: 'Free tier available via AI Studio key; per-model daily caps.',
    freeTierNoteFa: 'پلن رایگان با کلید AI Studio؛ سقف روزانه برای هر مدل.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://aistudio.google.com/apikey'
  },
  {
    id: 'hf-router',
    name: 'Hugging Face Router',
    kind: 'cloud',
    tier: 'free-key',
    baseUrl: 'https://router.huggingface.co/v1',
    docsUrl: 'https://huggingface.co/docs/inference-providers',
    signupUrl: 'https://huggingface.co/settings/tokens',
    freeTierNote: 'Free monthly inference credits on HF accounts; limited concurrency.',
    freeTierNoteFa: 'اعتبار رایگان ماهانه برای حساب‌های Hugging Face؛ همروندی محدود.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://huggingface.co/settings/tokens'
  },
  {
    id: 'together',
    name: 'Together AI',
    kind: 'cloud',
    tier: 'paid',
    baseUrl: 'https://api.together.xyz/v1',
    docsUrl: 'https://docs.together.ai',
    signupUrl: 'https://api.together.ai',
    freeTierNote: 'Some free endpoints occasionally available; otherwise pay-per-token with small signup credit.',
    freeTierNoteFa: 'گاهی برخی مدل‌های رایگان دارد؛ در غیر این صورت پرداخت به‌ازای توکن با اعتبار اولیه کم.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://api.together.ai/settings/api-keys'
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    kind: 'cloud',
    tier: 'paid',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    docsUrl: 'https://docs.fireworks.ai',
    signupUrl: 'https://fireworks.ai/account/api-keys',
    freeTierNote: 'Pay-per-token with $1 free trial credit.',
    freeTierNoteFa: 'پرداخت به‌ازای توکن با ۱ دلار اعتبار آزمایشی.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://fireworks.ai/account/api-keys'
  },
  {
    id: 'novita',
    name: 'Novita AI',
    kind: 'cloud',
    tier: 'paid',
    baseUrl: 'https://api.novita.ai/v3/openai',
    docsUrl: 'https://novita.ai/docs',
    signupUrl: 'https://novita.ai/dashboard/keys',
    freeTierNote: 'Pay-per-token with signup credit.',
    freeTierNoteFa: 'پرداخت به‌ازای توکن با اعتبار ثبت‌نام.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://novita.ai/dashboard/keys'
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow',
    kind: 'cloud',
    tier: 'free-key',
    baseUrl: 'https://api.siliconflow.cn/v1',
    docsUrl: 'https://docs.siliconflow.cn',
    signupUrl: 'https://cloud.siliconflow.cn/account/ak',
    freeTierNote: 'Free tier includes several small open models; roster changes — verify in console.',
    freeTierNoteFa: 'پلن رایگان شامل چند مدل کوچک متن‌باز؛ فهرست تغییر می‌کند — در کنسول بررسی کنید.',
    modelsEndpoint: '/models',
    needsKey: true,
    keyUrl: 'https://cloud.siliconflow.cn/account/ak'
  },
  {
    id: 'ollama',
    name: 'Ollama (this device)',
    kind: 'local',
    tier: 'free-nokey',
    baseUrl: 'http://localhost:11434/v1',
    docsUrl: 'https://ollama.com',
    freeTierNote: 'Runs on your own machine via Ollama. Enable CORS for browser use (OLLAMA_ORIGINS).',
    freeTierNoteFa: 'روی دستگاه خودتان با Ollama اجرا می‌شود. برای استفاده از مرورگر CORS را فعال کنید (OLLAMA_ORIGINS).',
    modelsEndpoint: '/models',
    needsKey: false
  },
  {
    id: 'lmstudio',
    name: 'LM Studio (this device)',
    kind: 'local',
    tier: 'free-nokey',
    baseUrl: 'http://localhost:1234/v1',
    docsUrl: 'https://lmstudio.ai',
    freeTierNote: 'Runs on your own machine via LM Studio local server.',
    freeTierNoteFa: 'روی دستگاه خودتان با سرور محلی LM Studio اجرا می‌شود.',
    modelsEndpoint: '/models',
    needsKey: false
  }
];

export function presetById(id: string): ProviderPreset | undefined {
  return PRESETS.find((p) => p.id === id);
}
