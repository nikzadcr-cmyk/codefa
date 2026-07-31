// کلاینت چند‌پرووایدری: OpenAI-compatible + Anthropic نیتیو — استریم SSE روی XHR (موبایل + وب)
import { enrichModel, ModelInfo, PROVIDER_MAP, ProviderSpec } from './providers';

export interface OAIToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
  /** امضای فکریٔ Gemini 3 — باید دست‌نخورده برگردد */
  extra_content?: { google?: { thought_signature?: string } };
}

export interface OAIChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string | null;
  tool_calls?: OAIToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface ClientConfig {
  provider: ProviderSpec;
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

export function clientConfig(s: {
  provider: keyof typeof PROVIDER_MAP;
  customBaseUrl: string;
  apiKey: string;
  model: string;
}): ClientConfig {
  const provider = PROVIDER_MAP[s.provider];
  const baseUrl = (provider.editableBaseUrl ? s.customBaseUrl || provider.baseUrl : provider.baseUrl).replace(/\/+$/, '');
  if (!baseUrl) throw new Error('آدرس API تنظیم نشده است — از تب «تنظیمات» آدرس را وارد کن.');
  if (!provider.optionalKey && !s.apiKey) throw new Error(`کلید API برای ${provider.short} تنظیم نشده است — از تب «تنظیمات» وارد کن.`);
  if (!s.model) throw new Error('مدل انتخاب نشده است — از تب «تنظیمات» یک مدل برگزین.');
  return { provider, baseUrl, apiKey: s.apiKey, model: s.model };
}

function headers(cfg: ClientConfig): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.provider.mode === 'anthropic') {
    if (cfg.apiKey) h['x-api-key'] = cfg.apiKey;
    h['anthropic-version'] = '2023-06-01';
    h['anthropic-dangerous-direct-browser-access'] = 'true';
  } else if (cfg.apiKey) {
    h['Authorization'] = `Bearer ${cfg.apiKey}`;
  }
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
  if (status === 401 || status === 403) msg = `کلید API نامعتبر یا دسترسی ندارد (${status}). ` + msg;
  else if (status === 402) msg = 'اعتبار حساب کافی نیست (402). ' + msg;
  else if (status === 404) msg = 'مدل یا مسیر پیدا نشد (404) — نام مدل و Base URL را بررسی کن.';
  else if (status === 429) msg = 'محدودیت نرخ درخواست (429) — کمی صبر کن و دوباره تلاش کن.';
  else if (status >= 500) msg = `خطای سرور ارائه‌دهنده (${status}). ` + msg;
  return new Error(msg);
}

/* ---------------- تبدیل به قالب Anthropic ---------------- */

function toAnthropicMessages(messages: OAIChatMessage[]): { system?: string; messages: unknown[] } {
  const systemParts: string[] = [];
  const out: any[] = [];
  for (const m of messages) {
    if (m.role === 'system') {
      if (m.content) systemParts.push(String(m.content));
    } else if (m.role === 'user') {
      out.push({ role: 'user', content: [{ type: 'text', text: String(m.content ?? '') }] });
    } else if (m.role === 'assistant') {
      const blocks: any[] = [];
      if (m.content) blocks.push({ type: 'text', text: m.content });
      for (const tc of m.tool_calls ?? []) {
        let input: Record<string, unknown> = {};
        try {
          input = JSON.parse(tc.function.arguments || '{}');
        } catch {}
        blocks.push({ type: 'tool_use', id: tc.id, name: tc.function.name, input });
      }
      out.push({ role: 'assistant', content: blocks.length ? blocks : [{ type: 'text', text: '.' }] });
    } else if (m.role === 'tool') {
      const block = { type: 'tool_result', tool_use_id: m.tool_call_id, content: String(m.content ?? '') };
      const last = out[out.length - 1];
      if (last?.role === 'user' && Array.isArray(last.content) && last.content[0]?.type === 'tool_result') {
        last.content.push(block);
      } else {
        out.push({ role: 'user', content: [block] });
      }
    }
  }
  const merged: any[] = [];
  for (const msg of out) {
    const last = merged[merged.length - 1];
    if (last && last.role === msg.role && msg.content?.[0]?.type !== 'tool_result') {
      last.content = [...last.content, ...msg.content];
    } else {
      merged.push({ ...msg });
    }
  }
  return { system: systemParts.join('\n') || undefined, messages: merged };
}

function toAnthropicTools(tools?: unknown[]): unknown[] | undefined {
  if (!tools?.length) return undefined;
  return tools.map((t: any) => ({
    name: t?.function?.name,
    description: t?.function?.description,
    input_schema: t?.function?.parameters ?? { type: 'object' },
  }));
}

function buildBody(cfg: ClientConfig, params: ChatParams, stream: boolean): { url: string; body: string } {
  if (cfg.provider.mode === 'anthropic') {
    const { system, messages } = toAnthropicMessages(params.messages);
    return {
      url: cfg.baseUrl + '/v1/messages',
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: 4096,
        system,
        messages,
        tools: toAnthropicTools(params.tools),
        temperature: params.temperature,
        stream,
      }),
    };
  }
  const isGoogle = cfg.baseUrl.includes('generativelanguage.googleapis.com');
  const messages = isGoogle
    ? params.messages.map((m) => {
        if (m.role === 'assistant' && m.tool_calls?.length) {
          // Gemini 3: امضای فکری الزامی است؛ برای پیام‌های قدیمی از امضای دامی گوگل استفاده می‌کنیم
          return {
            ...m,
            tool_calls: m.tool_calls.map((tc) => ({
              ...tc,
              extra_content: tc.extra_content ?? {
                google: { thought_signature: 'skip_thought_signature_validator' },
              },
            })),
          };
        }
        if (m.role === 'tool') {
          const { name, ...rest } = m;
          return rest;
        }
        return m;
      })
    : params.messages;
  return {
    url: cfg.baseUrl + '/chat/completions',
    body: JSON.stringify({
      model: cfg.model,
      messages,
      tools: params.tools,
      temperature: params.temperature,
      stream,
    }),
  };
}

/* ---------------- پارس پاسخ ---------------- */

function parseOAIComplete(json: any): AssistantTurn {
  const msg = json?.choices?.[0]?.message ?? {};
  return {
    content: typeof msg.content === 'string' ? msg.content : '',
    toolCalls: (msg.tool_calls ?? []).map((t: any) => ({
      id: t.id,
      type: 'function' as const,
      function: { name: t?.function?.name ?? '', arguments: t?.function?.arguments ?? '' },
      ...(t?.extra_content ? { extra_content: t.extra_content } : {}),
    })),
  };
}

function parseAnthropicComplete(json: any): AssistantTurn {
  let content = '';
  const toolCalls: OAIToolCall[] = [];
  for (const b of json?.content ?? []) {
    if (b?.type === 'text') content += b.text ?? '';
    else if (b?.type === 'tool_use') {
      toolCalls.push({
        id: b.id,
        type: 'function',
        function: { name: b.name ?? '', arguments: JSON.stringify(b.input ?? {}) },
      });
    }
  }
  return { content, toolCalls };
}

/** درخواست غیراستریمی */
export async function chatOnce(cfg: ClientConfig, params: ChatParams): Promise<AssistantTurn> {
  const { url, body } = buildBody(cfg, params, false);
  const res = await fetch(url, { method: 'POST', headers: headers(cfg), body, signal: params.signal });
  const text = await res.text();
  if (!res.ok) throw apiError(res.status, text);
  const json = JSON.parse(text);
  return cfg.provider.mode === 'anthropic' ? parseAnthropicComplete(json) : parseOAIComplete(json);
}

/** استریم SSE با XHR — از هر دو قالب OpenAI و Anthropic پشتیبانی می‌کند */
export function chatStream(cfg: ClientConfig, params: ChatParams, onDelta: (text: string) => void): Promise<AssistantTurn> {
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
      const { url, body } = buildBody(cfg, params, true);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      const hs = headers(cfg);
      for (const k of Object.keys(hs)) xhr.setRequestHeader(k, hs[k]);

      const anthropic = cfg.provider.mode === 'anthropic';
      let consumed = 0;
      let buffer = '';
      let sawSSE = false;
      let content = '';
      const toolCalls: OAIToolCall[] = [];
      const ablocks: Array<{ id: string; name: string; args: string }> = [];

      const applyOAIToolDelta = (delta: any) => {
        const idx = typeof delta?.index === 'number' ? delta.index : 0;
        while (toolCalls.length <= idx) {
          toolCalls.push({ id: `call_${toolCalls.length}`, type: 'function', function: { name: '', arguments: '' } });
        }
        const tc = toolCalls[idx];
        if (delta?.id) tc.id = delta.id;
        if (delta?.function?.name) tc.function.name += delta.function.name;
        if (delta?.function?.arguments) tc.function.arguments += delta.function.arguments;
        const sig: string | undefined = delta?.extra_content?.google?.thought_signature;
        if (sig) {
          const prev = tc.extra_content?.google?.thought_signature ?? '';
          tc.extra_content = { google: { thought_signature: prev + sig } };
        }
      };

      const handleLine = (line: string) => {
        const t = line.trim();
        if (!t.startsWith('data:')) return;
        const payload = t.slice(5).trim();
        if (!payload || payload === '[DONE]') return;
        sawSSE = true;
        let json: any;
        try {
          json = JSON.parse(payload);
        } catch {
          return;
        }
        if (anthropic) {
          if (json?.type === 'content_block_start') {
            const cb = json.content_block ?? {};
            ablocks[json.index] = { id: cb.id ?? `toolu_${json.index}`, name: cb.name ?? '', args: '' };
          } else if (json?.type === 'content_block_delta') {
            const d = json.delta ?? {};
            if (d.type === 'text_delta' && d.text) {
              content += d.text;
              onDelta(d.text);
            } else if (d.type === 'input_json_delta') {
              const b = ablocks[json.index];
              if (b) b.args += d.partial_json ?? '';
            }
          }
        } else {
          const delta = json?.choices?.[0]?.delta;
          if (typeof delta?.content === 'string' && delta.content) {
            content += delta.content;
            onDelta(delta.content);
          }
          if (Array.isArray(delta?.tool_calls)) {
            for (const d of delta.tool_calls) applyOAIToolDelta(d);
          }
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
      xhr.onerror = () => fail(new Error('خطای شبکه — اتصال اینترنت، آدرس API یا فیلترشکن را بررسی کن.'));
      xhr.onabort = () => fail(Object.assign(new Error('aborted'), { name: 'AbortError' }));
      xhr.onload = () => {
        consume();
        if (buffer.trim()) handleLine(buffer);
        if (xhr.status >= 400) return fail(apiError(xhr.status, xhr.responseText));
        if (sawSSE || content || toolCalls.length || (anthropic && ablocks.length)) {
          if (anthropic) {
            for (const b of ablocks) {
              if (b?.name) toolCalls.push({ id: b.id, type: 'function', function: { name: b.name, arguments: b.args || '{}' } });
            }
          }
          return done({ content, toolCalls: toolCalls.filter((t) => t.function.name) });
        }
        // fallback برای سرورهایی که استریم را نادیده می‌گیرند
        try {
          const json = JSON.parse(xhr.responseText);
          const turn = anthropic ? parseAnthropicComplete(json) : parseOAIComplete(json);
          if (turn.content) onDelta(turn.content);
          done(turn);
        } catch {
          fail(new Error('پاسخ نامعتبر از سرور دریافت شد.'));
        }
      };

      params.signal?.addEventListener('abort', () => xhr.abort());
      xhr.send(body);
    } catch (e: any) {
      fail(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

/* ---------------- دریافت مدل‌ها از API ---------------- */

export async function fetchModels(cfg: ClientConfig): Promise<ModelInfo[]> {
  const { provider } = cfg;
  if (provider.modelsEndpoint === null) throw new Error(`${provider.short} لیست مدل از API نمی‌دهد — از پیش‌فرض‌ها یا تایپ دستی استفاده کن.`);
  const path = provider.modelsEndpoint ?? (provider.mode === 'anthropic' ? '/v1/models' : '/models');
  let res: Response;
  try {
    res = await fetch(cfg.baseUrl + path, { headers: headers(cfg) });
  } catch {
    throw new Error('خطای شبکه هنگام دریافت مدل‌ها — آدرس و اینترنت را بررسی کن.');
  }
  if (!res.ok) throw apiError(res.status, await res.text());
  const json = await res.json();
  const arr: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json?.models) ? json.models : [];
  if (!arr.length) throw new Error('لیست مدل خالی برگشت.');
  const ids = arr
    .map((m: any) => (typeof m === 'string' ? m : m?.id ?? m?.name))
    .filter(Boolean)
    .sort((a: string, b: string) => a.localeCompare(b));
  return ids.map((id: string) => enrichModel(id, arr.find((m: any) => (m?.id ?? m?.name ?? m) === id)));
}

/* ---------------- تست اتصال + اعتبار ---------------- */

export async function testConnection(cfg: ClientConfig): Promise<string> {
  try {
    const models = await fetchModels(cfg);
    const found = models.some((m) => m.id === cfg.model);
    return found
      ? `اتصال برقرار شد ✅ — ${models.length} مدل در دسترس`
      : `اتصال برقرار شد ✅ (${models.length} مدل) ولی «${cfg.model}» بینشان نیست — از دکمهٔ «دریافت مدل‌ها» لیست را بگیر.`;
  } catch {
    const turn = await chatOnce(cfg, { messages: [{ role: 'user', content: 'پینگ' }], temperature: 0 });
    return turn ? 'اتصال برقرار شد ✅ (با چت آزمایشی — لیست مدل پشتیبانی نمی‌شود)' : 'خطا';
  }
}

/** اعتبار باقی‌ماندهٔ OpenRouter — فقط برای کلیدهای sk-or-v1 */
export async function fetchOpenRouterCredits(cfg: ClientConfig): Promise<string | null> {
  if (cfg.provider.id !== 'openrouter' || !cfg.apiKey.startsWith('sk-or-')) return null;
  try {
    const res = await fetch('https://openrouter.ai/api/v1/credits', { headers: headers(cfg) });
    if (!res.ok) return null;
    const j = await res.json();
    const d = j?.data;
    if (typeof d?.total_credits !== 'number') return null;
    const remaining = d.total_credits - (d.total_usage ?? 0);
    return `💳 اعتبار باقی‌ماندهٔ OpenRouter: ~${remaining.toFixed(2)}$ از ${d.total_credits.toFixed(2)}$`;
  } catch {
    return null;
  }
}

export { enrichModel, fmtContext, ModelInfo, PROVIDER_MAP, PROVIDERS, ProviderSpec } from './providers';
