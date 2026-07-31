// حلقهٔ ایجنت گفتگو — استریم پاسخ + اجرای ابزار تا پایان کار
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { zustandStorage } from '@/lib/kv';
import { AssistantTurn, chatStream, clientConfig, OAIChatMessage } from '@/agent/client';
import { runTool, TOOLS_OPENAI } from '@/agent/tools';
import { useSettings } from './settings';
import { useShell } from './shell';

export interface ToolCallMeta {
  id: string;
  name: string;
  args: string;
  /** امضای فکریٔ Gemini 3 برای برگرداندن به API */
  sig?: string;
}

export interface UIMessage {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: ToolCallMeta[];
  toolCallId?: string;
  toolName?: string;
  toolArgs?: string;
  toolStatus?: 'running' | 'done' | 'error';
  ts?: number;
}

const MAX_ITERATIONS = 12;

function systemPrompt(cwd: string): string {
  return `تو «کدفا» هستی؛ یک ایجنت کدنویسی هوشمند و فارسی‌زبان داخل یک اپ موبایل (شبیه Cursor).
قوانین مهم:
- همیشه فارسی، روان و دوستانه جواب بده و جواب‌های غیرکدی را کوتاه نگه دار.
- برای ساخت، خواندن و ویرایش فایل یا اجرای دستور، «واقعاً» از ابزارها استفاده کن؛ فقط توضیح نده.
- مسیرها از ریشهٔ فضای کاری شروع می‌شوند: / — مسیر فعلی شل: ${cwd}
- وقتی پروژه می‌سازی: اول فایل‌ها را با write_file بساز، بعد خلاصهٔ کوتاهی بده و بگو کاربر چطور آن را اجرا/تست کند.
- اگر ابزار خطا داد، خودت علت را حدس بزن، اصلاح کن و دوباره تلاش کن.
- کدها را در بلاک \`\`\` با نام زبان بنویس.
- تاریخ امروز: ${new Date().toLocaleDateString('fa-IR')}`;
}

function toOAI(list: UIMessage[]): OAIChatMessage[] {
  const out: OAIChatMessage[] = [];
  for (const m of list) {
    if (m.role === 'user') {
      out.push({ role: 'user', content: m.content });
    } else if (m.role === 'assistant') {
      const msg: OAIChatMessage = { role: 'assistant', content: m.content || null };
      if (m.toolCalls?.length) {
        msg.tool_calls = m.toolCalls.map((t) => ({
          id: t.id,
          type: 'function' as const,
          function: { name: t.name, arguments: t.args },
          ...(t.sig ? { extra_content: { google: { thought_signature: t.sig } } } : {}),
        }));
      }
      out.push(msg);
    } else if (m.role === 'tool' && m.toolCallId) {
      out.push({ role: 'tool', tool_call_id: m.toolCallId, name: m.toolName, content: m.content.slice(0, 4000) });
    }
  }
  return out.filter(
    (msg, i) => !(i === out.length - 1 && msg.role === 'assistant' && !msg.content && !msg.tool_calls),
  );
}

function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/network|failed to fetch|xhr/i.test(msg))
    return '📡 خطای شبکه — اینترنت، آدرس Base URL یا فیلترشکن را بررسی کن.';
  return `⚠️ ${msg}`;
}

const rid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

interface ChatState {
  messages: UIMessage[];
  sending: boolean;
  agentMode: boolean;
  setAgentMode: (v: boolean) => void;
  clear: () => void;
  stop: () => void;
  send: (text: string) => Promise<void>;
}

let abortCtl: AbortController | null = null;

export const useChat = create<ChatState>()(
  persist(
    (set, get) => ({
      messages: [],
      sending: false,
      agentMode: true,

      setAgentMode: (v) => set({ agentMode: v }),
      clear: () => set({ messages: [] }),
      stop: () => abortCtl?.abort(),

      send: async (text: string) => {
        const trimmed = text.trim();
        if (!trimmed || get().sending) return;

        const userMsg: UIMessage = { id: rid(), role: 'user', content: trimmed, ts: Date.now() };
        set({ messages: [...get().messages, userMsg], sending: true });
        abortCtl = new AbortController();

        const updateMsg = (id: string, patch: Partial<UIMessage>) =>
          set({ messages: get().messages.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
        const appendMsg = (m: UIMessage) => set({ messages: [...get().messages, m] });

        let currentAssistantId = '';
        const newAssistant = () => {
          const m: UIMessage = { id: rid(), role: 'assistant', content: '', ts: Date.now() };
          currentAssistantId = m.id;
          appendMsg(m);
        };

        newAssistant();

        try {
          const st = useSettings.getState();
          const cfg = clientConfig(st);
          const shell = useShell.getState();
          let oai: OAIChatMessage[] = [
            { role: 'system', content: systemPrompt(shell.cwd) },
            ...toOAI(get().messages.filter((m) => m.id !== currentAssistantId)),
          ];
          const agent = get().agentMode;

          for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
            const turn: AssistantTurn = await chatStream(
              cfg,
              {
                messages: oai,
                tools: agent ? ([...TOOLS_OPENAI] as unknown[]) : undefined,
                temperature: st.temperature,
                signal: abortCtl.signal,
              },
              (delta) => {
                const prev = get().messages.find((m) => m.id === currentAssistantId)?.content ?? '';
                updateMsg(currentAssistantId, { content: prev + delta });
              },
            );

            const callsMeta: ToolCallMeta[] = turn.toolCalls.map((t) => ({
              id: t.id,
              name: t.function.name,
              args: t.function.arguments,
              sig: t.extra_content?.google?.thought_signature,
            }));
            updateMsg(currentAssistantId, {
              content: turn.content,
              toolCalls: callsMeta.length ? callsMeta : undefined,
            });

            if (!agent || callsMeta.length === 0) break;

            oai.push({ role: 'assistant', content: turn.content || null, tool_calls: turn.toolCalls });

            for (const tc of turn.toolCalls) {
              const tmsg: UIMessage = {
                id: rid(),
                role: 'tool',
                content: '',
                toolCallId: tc.id,
                toolName: tc.function.name,
                toolArgs: tc.function.arguments,
                toolStatus: 'running',
                ts: Date.now(),
              };
              appendMsg(tmsg);

              let result = '';
              let status: 'done' | 'error' = 'done';
              try {
                const r = await runTool(tc.function.name, tc.function.arguments, useShell.getState().cwd);
                result = r.result;
                if (r.cwd) useShell.getState().setCwd(r.cwd);
                if (tc.function.name === 'run_shell') {
                  let cmd = '';
                  try {
                    cmd = String(JSON.parse(tc.function.arguments || '{}').command ?? '');
                  } catch {}
                  const sh = useShell.getState();
                  sh.push({ id: rid(), kind: 'cmd', text: cmd || '?', ts: Date.now() });
                  if (result.trim()) sh.push({ id: rid(), kind: 'out', text: result, ts: Date.now() });
                }
              } catch (e) {
                status = 'error';
                result = 'خطا: ' + (e instanceof Error ? e.message : String(e));
              }

              updateMsg(tmsg.id, { content: result, toolStatus: status });
              oai.push({
                role: 'tool',
                tool_call_id: tc.id,
                name: tc.function.name,
                content: result.slice(0, 4000),
              });
            }

            newAssistant();
          }
        } catch (e) {
          const aborted = e instanceof Error && e.name === 'AbortError';
          updateMsg(currentAssistantId, { content: aborted ? '⛔ متوقف شد.' : friendlyError(e) });
        } finally {
          const msgs = get().messages;
          const last = msgs[msgs.length - 1];
          if (last?.role === 'assistant' && !last.content && !last.toolCalls?.length) {
            set({ messages: msgs.slice(0, -1) });
          }
          set({ sending: false });
          abortCtl = null;
        }
      },
    }),
    {
      name: 'codefa.chat.v1',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (s) => ({ messages: s.messages.slice(-80), agentMode: s.agentMode }),
    },
  ),
);
