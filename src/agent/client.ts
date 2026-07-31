// کلاینت OpenAI-compatible با پشتیبانی استریم SSE (روی XHR — در موبایل و وب کار می‌کند)
import type { ProviderId } from '@/state/settings';

export interface OAIToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export interface OAIChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string | null;
  tool_calls?: OAIToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface ClientConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface ChatParams {
  messages: OAIChatMessage[];
  tools?: unknown[];
  temperature?: number;
  signal?: AbortSignal;
}

export interface AssistantTurn {
  content: string;
  toolCalls: OAIToolCall[];
}

export const PROVIDERS: Record<ProviderId, { label: string; baseUrl: string; models: string[] }> = {
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: [
      'openai/gpt-4o-mini',
      'openai/gpt-4o',
      'anthropic/claude-sonnet-4',
      'google/gemini-2.0-flash-001',
      'deepseek/deepseek-chat-v3-0324',
      'meta-llama/llama-3.3-70b-instruct',
    ],
  },
  custom: { label: 'سفارشی (سازگار با OpenAI)', baseUrl: '', models: [] },
};

export function clientConfig(s: {
  provider: ProviderId;
  customBaseUrl: string;
  apiKey: string;
  model: string;
}): ClientConfig {
  const baseUrl = (s.provider === 'custom' ? s.customBaseUrl : PROVIDERS[s.provider].baseUrl).replace(/\/+$/, '');
  if (!baseUrl) throw new Error('آدرس API تنظیم نشده است — از تب «تنظیمات» آدرس را وارد کن.');
  if (!s.apiKey) throw new Error('کلید API تنظیم نشده است — از تب «تنظیمات» کلید را وارد کن.');
  if (!s.model) throw new Error('مدل انتخاب نشده است — از تب «تنظیمات» یک مدل برگزین.');
  return { baseUrl, apiKey: s.apiKey, model: s.model };
}

function headers(cfg: ClientConfig): Record<string, string> {
  const h: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cfg.apiKey}`,
  };
  if (cfg.baseUrl.includes('openrouter.ai')) {
    h['HTTP-Referer'] = 'https://codefa.app';
    h['X-Title'] = 'CodeFa';
  }
  return h;
}

function apiError(status: number, body: string): Error {
  let msg = body;
  try {
    const j = JSON.parse(body);
    msg = j?.error?.message ?? j?.message ?? body;
  } catch {}
  if (status === 401) msg = 'کلید API نامعتبر است (401). ' + msg;
  else if (status === 402) msg = 'اعتبار حساب کافی نیست (402). ' + msg;
  else if (status === 404) msg = 'مدل یا مسیر پیدا نشد (404). نام مدل و Base URL را بررسی کن.';
  else if (status === 429) msg = 'محدودیت نرخ درخواست (429). کمی صبر کن و دوباره تلاش کن.';
  else if (status >= 500) msg = 'خطای سرور ارائه‌دهنده (' + status + '). ' + msg;
  return new Error(msg);
}

/** درخواست غیراستریمی با fetch — به‌عنوان fallback */
export async function chatOnce(cfg: ClientConfig, params: ChatParams): Promise<AssistantTurn> {
  const res = await fetch(cfg.baseUrl + '/chat/completions', {
    method: 'POST',
    headers: headers(cfg),
    body: JSON.stringify({
      model: cfg.model,
      messages: params.messages,
      tools: params.tools,
      temperature: params.temperature,
      stream: false,
    }),
    signal: params.signal,
  });
  const text = await res.text();
  if (!res.ok) throw apiError(res.status, text);
  const json = JSON.parse(text);
  const msg = json?.choices?.[0]?.message ?? {};
  return {
    content: typeof msg.content === 'string' ? msg.content : '',
    toolCalls: (msg.tool_calls ?? []).map((t: any) => ({
      id: t.id,
      type: 'function' as const,
      function: { name: t?.function?.name ?? '', arguments: t?.function?.arguments ?? '' },
    })),
  };
}

/** درخواست استریمی با XHR — در React Native و مرورگر کار می‌کند */
export function chatStream(
  cfg: ClientConfig,
  params: ChatParams,
  onDelta: (text: string) => void,
): Promise<AssistantTurn> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (e: Error) => {
      if (!settled) {
        settled = true;
        reject(e);
      }
    };
    const done = (t: AssistantTurn) => {
      if (!settled) {
        settled = true;
        resolve(t);
      }
    };

    try {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', cfg.baseUrl + '/chat/completions');
      const hs = headers(cfg);
      for (const k of Object.keys(hs)) xhr.setRequestHeader(k, hs[k]);

      let consumed = 0;
      let buffer = '';
      let content = '';
      let sawSSE = false;
      const toolCalls: OAIToolCall[] = [];

      const applyToolDelta = (delta: any) => {
        const idx: number = typeof delta?.index === 'number' ? delta.index : toolCalls.length - 1 < 0 ? 0 : delta?.index ?? 0;
        while (toolCalls.length <= idx) {
          toolCalls.push({ id: `call_${toolCalls.length}`, type: 'function', function: { name: '', arguments: '' } });
        }
        const tc = toolCalls[idx];
        if (delta?.id) tc.id = delta.id;
        if (delta?.function?.name) tc.function.name += delta.function.name;
        if (delta?.function?.arguments) tc.function.arguments += delta.function.arguments;
      };

      const handleLine = (line: string) => {
        const t = line.trim();
        if (!t.startsWith('data:')) return;
        const payload = t.slice(5).trim();
        if (payload === '[DONE]') return;
        sawSSE = true;
        let json: any;
        try {
          json = JSON.parse(payload);
        } catch {
          return;
        }
        const delta = json?.choices?.[0]?.delta;
        if (typeof delta?.content === 'string' && delta.content) {
          content += delta.content;
          onDelta(delta.content);
        }
        if (Array.isArray(delta?.tool_calls)) {
          for (const d of delta.tool_calls) applyToolDelta(d);
        }
        const finish = json?.choices?.[0]?.finish_reason;
        if (finish) {
          // پایان این turn — منتظر onLoad کامل می‌مانیم
        }
      };

      const consume = () => {
        const fresh = xhr.responseText.slice(consumed);
        consumed = xhr.responseText.length;
        buffer += fresh;
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) handleLine(line);
      };

      xhr.onprogress = () => consume();
      xhr.onerror = () => fail(new Error('خطای شبکه — اتصال اینترنت یا آدرس API را بررسی کن.'));
      xhr.onabort = () => fail(Object.assign(new Error('aborted'), { name: 'AbortError' }));
      xhr.onload = () => {
        consume();
        if (buffer.trim()) handleLine(buffer);
        if (xhr.status >= 400) return fail(apiError(xhr.status, xhr.responseText));
        if (sawSSE || content || toolCalls.length) {
          return done({ content, toolCalls: toolCalls.filter((t) => t.function.name) });
        }
        // پاسخِ غیر SSE (بعضی سرورها استریم را نادیده می‌گیرند)
        try {
          const json = JSON.parse(xhr.responseText);
          const msg = json?.choices?.[0]?.message ?? {};
          const c = typeof msg.content === 'string' ? msg.content : '';
          if (c) onDelta(c);
          done({
            content: c,
            toolCalls: (msg.tool_calls ?? []).map((t: any) => ({
              id: t.id,
              type: 'function' as const,
              function: { name: t?.function?.name ?? '', arguments: t?.function?.arguments ?? '' },
            })),
          });
        } catch {
          fail(new Error('پاسخ نامعتبر از سرور دریافت شد.'));
        }
      };

      params.signal?.addEventListener('abort', () => xhr.abort());
      xhr.send(
        JSON.stringify({
          model: cfg.model,
          messages: params.messages,
          tools: params.tools,
          temperature: params.temperature,
          stream: true,
        }),
      );
    } catch (e: any) {
      fail(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

/** تست اتصال: ابتدا /models، در صورت نشدن یک چت خیلی کوتاه */
export async function testConnection(cfg: ClientConfig): Promise<string> {
  try {
    const res = await fetch(cfg.baseUrl + '/models', { headers: headers(cfg) });
    if (res.ok) {
      const j = await res.json();
      const n = Array.isArray(j?.data) ? j.data.length : 0;
      const hasModel = !cfg.model || (Array.isArray(j?.data) && j.data.some((m: any) => m?.id === cfg.model));
      return hasModel
        ? `اتصال برقرار شد ✅ (${n} مدل در دسترس)`
        : `اتصال برقرار شد ✅ ولی مدل «${cfg.model}» در لیست نیست — نام مدل را بررسی کن.`;
    }
    throw apiError(res.status, await res.text());
  } catch (e: any) {
    const turn = await chatOnce(cfg, {
      messages: [{ role: 'user', content: 'پینگ' }],
      temperature: 0,
    });
    return turn ? 'اتصال برقرار شد ✅ (از طریق چت آزمایشی)' : 'خطا';
  }
}
