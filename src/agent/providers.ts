// رجیستری همهٔ پرووایدرهای هوش مصنوعی + تشخیص خودکار + جدول قابلیت‌ها
import type { ProviderId } from '@/state/settings';

export interface ProviderSpec {
  id: ProviderId;
  label: string;
  short: string;
  emoji: string;
  color: string;
  mode: 'openai' | 'anthropic';
  baseUrl: string;
  editableBaseUrl?: boolean;
  baseUrlHint?: string;
  optionalKey?: boolean;
  models: string[];
  keyPattern?: RegExp;
  /** مسیر لیست مدل‌ها نسبت به baseUrl؛ null یعنی لیست ندارد */
  modelsEndpoint?: string | null;
}

export const PROVIDERS: ProviderSpec[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter — همهٔ مدل‌ها با یک کلید',
    short: 'OpenRouter',
    emoji: '🌐',
    color: '#6566F1',
    mode: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4', 'deepseek/deepseek-chat-v3-0324'],
    keyPattern: /^sk-or-/,
  },
  {
    id: 'openai',
    label: 'OpenAI (GPT)',
    short: 'OpenAI',
    emoji: '🟢',
    color: '#10A37F',
    mode: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
    keyPattern: /^sk-(?!ant|or)[A-Za-z0-9_-]{20,}$/,
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude — API نیتیو',
    short: 'Claude',
    emoji: '🟠',
    color: '#D97757',
    mode: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    models: ['claude-sonnet-4-5', 'claude-opus-4-5', 'claude-haiku-4-5', 'claude-sonnet-4-20250514'],
    keyPattern: /^sk-ant-/,
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    short: 'Gemini',
    emoji: '💠',
    color: '#4796E3',
    mode: 'openai',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    keyPattern: /^AIza/,
    modelsEndpoint: '/models',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    short: 'DeepSeek',
    emoji: '🐋',
    color: '#4D6BFE',
    mode: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
  },
  {
    id: 'xai',
    label: 'xAI Grok',
    short: 'Grok',
    emoji: '⚡',
    color: '#9AA4B2',
    mode: 'openai',
    baseUrl: 'https://api.x.ai/v1',
    models: ['grok-4', 'grok-3', 'grok-3-mini'],
    keyPattern: /^xai-/,
  },
  {
    id: 'groq',
    label: 'Groq — خیلی سریع',
    short: 'Groq',
    emoji: '🚀',
    color: '#F55036',
    mode: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
    keyPattern: /^gsk_/,
  },
  {
    id: 'mistral',
    label: 'Mistral AI',
    short: 'Mistral',
    emoji: '🌀',
    color: '#FF7000',
    mode: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    models: ['mistral-large-latest', 'mistral-small-latest', 'codestral-latest'],
  },
  {
    id: 'together',
    label: 'Together AI',
    short: 'Together',
    emoji: '🤝',
    color: '#0F6FFF',
    mode: 'openai',
    baseUrl: 'https://api.together.xyz/v1',
    models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'deepseek-ai/DeepSeek-V3'],
  },
  {
    id: 'fireworks',
    label: 'Fireworks AI',
    short: 'Fireworks',
    emoji: '🎆',
    color: '#FB8A01',
    mode: 'openai',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    models: ['accounts/fireworks/models/llama-v3p3-70b-instruct', 'accounts/fireworks/models/deepseek-v3'],
  },
  {
    id: 'perplexity',
    label: 'Perplexity',
    short: 'Perplexity',
    emoji: '🔎',
    color: '#20B8CD',
    mode: 'openai',
    baseUrl: 'https://api.perplexity.ai',
    models: ['sonar', 'sonar-pro', 'sonar-reasoning'],
    keyPattern: /^pplx-/,
    modelsEndpoint: '/models',
  },
  {
    id: 'huggingface',
    label: 'Hugging Face',
    short: 'HF',
    emoji: '🤗',
    color: '#E8B73B',
    mode: 'openai',
    baseUrl: 'https://router.huggingface.co/v1',
    models: ['meta-llama/Llama-3.3-70B-Instruct', 'Qwen/Qwen2.5-72B-Instruct'],
    keyPattern: /^hf_/,
  },
  {
    id: 'cohere',
    label: 'Cohere',
    short: 'Cohere',
    emoji: '🌿',
    color: '#39C8A5',
    mode: 'openai',
    baseUrl: 'https://api.cohere.com/compatibility/v1',
    models: ['command-r-plus', 'command-r'],
    modelsEndpoint: '/models',
  },
  {
    id: 'cerebras',
    label: 'Cerebras',
    short: 'Cerebras',
    emoji: '🧠',
    color: '#B564F7',
    mode: 'openai',
    baseUrl: 'https://api.cerebras.ai/v1',
    models: ['llama-3.3-70b', 'llama-3.1-8b'],
  },
  {
    id: 'sambanova',
    label: 'SambaNova',
    short: 'Samba',
    emoji: '💃',
    color: '#E45826',
    mode: 'openai',
    baseUrl: 'https://api.sambanova.ai/v1',
    models: ['Meta-Llama-3.3-70B-Instruct', 'DeepSeek-V3-0324'],
  },
  {
    id: 'cloudflare',
    label: 'Cloudflare Workers AI',
    short: 'Cloudflare',
    emoji: '🟧',
    color: '#F6821F',
    mode: 'openai',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1',
    editableBaseUrl: true,
    baseUrlHint: 'ACCOUNT_ID را با شناسهٔ حسابت جایگزین کن',
    models: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
  },
  {
    id: 'ollama',
    label: 'Ollama (لوکال)',
    short: 'Ollama',
    emoji: '🦙',
    color: '#EBEBEB',
    mode: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    editableBaseUrl: true,
    baseUrlHint: 'اگر روی گوشی اجراست، IP کامپیوتر را بزن: http://192.168.1.x:11434/v1',
    optionalKey: true,
    models: ['qwen2.5:7b', 'llama3.1:8b'],
  },
  {
    id: 'lmstudio',
    label: 'LM Studio (لوکال)',
    short: 'LM Studio',
    emoji: '🖥️',
    color: '#6FB7FF',
    mode: 'openai',
    baseUrl: 'http://localhost:1234/v1',
    editableBaseUrl: true,
    optionalKey: true,
    models: [],
    modelsEndpoint: '/models',
  },
  {
    id: 'custom',
    label: 'سفارشی — هر API سازگار با OpenAI',
    short: 'سفارشی',
    emoji: '🛠️',
    color: '#7C5CFF',
    mode: 'openai',
    baseUrl: '',
    editableBaseUrl: true,
    baseUrlHint: 'مثل https://api.example.com/v1 — بدون /chat/completions آخرش',
    optionalKey: true,
    models: [],
  },
];

export const PROVIDER_MAP = Object.fromEntries(PROVIDERS.map((p) => [p.id, p])) as Record<
  ProviderId,
  ProviderSpec
>;

/** تشخیص خودکار پرووایدر از روی قالب کلید API */
export function detectProviderFromKey(key: string): ProviderId | null {
  const k = key.trim();
  if (!k || k.length < 8) return null;
  for (const p of PROVIDERS) {
    if (p.keyPattern?.test(k)) return p.id;
  }
  return null;
}

/* ---------- جدول قابلیت‌ها و سقف کانتکست ---------- */

export interface ModelInfo {
  id: string;
  context?: number | null;
  tools?: boolean | null;
  vision?: boolean | null;
  note?: string;
}

const CAPS: Array<[RegExp, Partial<ModelInfo>]> = [
  [/gpt-4\.1|gpt-4o|chatgpt-4o/i, { context: 128000, tools: true, vision: true }],
  [/gpt-4-turbo/i, { context: 128000, tools: true, vision: true }],
  [/^o[134]/i, { context: 200000, tools: true, vision: true }],
  [/claude-(sonnet|opus|haiku)-[34]/i, { context: 200000, tools: true, vision: true }],
  [/gemini-2/i, { context: 1000000, tools: true, vision: true }],
  [/gemini-1\.5/i, { context: 1000000, tools: true, vision: true }],
  [/deepseek-reasoner/i, { context: 64000, tools: true, vision: false }],
  [/deepseek-chat|deepseek-v3/i, { context: 64000, tools: true, vision: false }],
  [/grok-4/i, { context: 256000, tools: true, vision: true }],
  [/grok-3/i, { context: 131072, tools: true, vision: false }],
  [/grok-2-vision/i, { context: 32768, tools: true, vision: true }],
  [/llama-?4/i, { context: 128000, tools: true, vision: true }],
  [/llama-?3\.[13]|llama-3p[13]/i, { context: 128000, tools: true, vision: false }],
  [/qwen2\.5|qwen-?3|qwq/i, { context: 128000, tools: true, vision: false }],
  [/qwen.*vl/i, { context: 128000, tools: true, vision: true }],
  [/mistral-large|mistral-medium|magistral/i, { context: 128000, tools: true, vision: false }],
  [/pixtral/i, { context: 128000, tools: true, vision: true }],
  [/codestral|mistral-small|ministral/i, { context: 128000, tools: true, vision: false }],
  [/command-r/i, { context: 128000, tools: true, vision: false }],
  [/sonar-pro|sonar-reasoning|sonar/i, { context: 128000, tools: false, vision: false, note: 'جستجوی آنلاین' }],
  [/phi-4/i, { context: 16000, tools: true, vision: false }],
];

/** ترکیب متادیتای API (مثل OpenRouter) با جدول داخلی */
export function enrichModel(id: string, raw?: any): ModelInfo {
  let info: ModelInfo = { id };
  for (const [re, caps] of CAPS) {
    if (re.test(id)) {
      info = { ...info, ...caps };
      break;
    }
  }
  if (raw) {
    if (typeof raw.context_length === 'number') info.context = raw.context_length;
    if (typeof raw.context === 'number') info.context = raw.context;
    if (raw?.architecture?.input_modalities?.includes?.('image')) info.vision = true;
    if (Array.isArray(raw?.supported_parameters) && raw.supported_parameters.includes('tools')) info.tools = true;
  }
  return info;
}

export function fmtContext(n?: number | null): string {
  if (!n) return '؟';
  if (n >= 1000000) return `${(n / 1000000).toFixed(n % 1000000 ? 1 : 0)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(n);
}
