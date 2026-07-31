// ابزارهای ایجنت: دسترسی به فایل‌سیستم مجازی و شل داخلی
import * as vfs from '@/lib/vfs';
import { exec } from '@/terminal/engine';

export const TOOLS_OPENAI = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'لیست فایل‌ها و پوشه‌های یک مسیر از فضای کاری کدفا',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'مسیر پوشه؛ پیش‌فرض «/»' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'خواندن محتوای یک فایل از فضای کاری',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'مسیر فایل، مثل /src/app.js' } },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'ساخت فایل جدید یا بازنویسی کامل یک فایل',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'مسیر فایل' },
          content: { type: 'string', description: 'محتوای کامل فایل' },
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: 'ویرایش نقطه‌ای فایل: جایگزینی یک متن با متن دیگر',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          find: { type: 'string', description: 'متن دقیقی که باید پیدا شود' },
          replace: { type: 'string', description: 'متن جایگزین' },
        },
        required: ['path', 'find', 'replace'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_file',
      description: 'حذف فایل یا پوشه',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string' } },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_shell',
      description: 'اجرای دستور در شل داخلی کدفا (ls, cat, mkdir, echo, ...) — دقیقاً همان ترمینالی که کاربر می‌بیند',
      parameters: {
        type: 'object',
        properties: { command: { type: 'string', description: 'دستور شل' } },
        required: ['command'],
      },
    },
  },
] as const;

export interface ToolResult {
  result: string;
  cwd?: string;
}

export async function runTool(name: string, argsJson: string, cwd: string): Promise<ToolResult> {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(argsJson || '{}');
  } catch {
    return { result: 'خطا: آرگومان‌های ابزار JSON معتبر نیست.' };
  }

  switch (name) {
    case 'list_files': {
      const nodes = await vfs.list(String(args.path ?? '/'));
      return {
        result: nodes.length
          ? nodes
              .map((n) => `${n.type === 'dir' ? '📁' : '📄'} ${n.name}${n.type === 'file' ? ` (${n.size} بایت)` : ''}`)
              .join('\n')
          : '(پوشه خالی است)',
      };
    }
    case 'read_file': {
      const content = await vfs.readFile(String(args.path ?? ''));
      return { result: content ?? `خطا: فایل «${String(args.path)}» پیدا نشد.` };
    }
    case 'write_file': {
      await vfs.writeFile(String(args.path ?? ''), String(args.content ?? ''));
      return { result: `✅ فایل ${String(args.path)} ذخیره شد.` };
    }
    case 'edit_file': {
      const p = String(args.path ?? '');
      const content = await vfs.readFile(p);
      if (content === null) return { result: `خطا: فایل «${p}» پیدا نشد.` };
      const find = String(args.find ?? '');
      if (!find || !content.includes(find)) return { result: 'خطا: متن موردنظر دقیقاً در فایل پیدا نشد.' };
      await vfs.writeFile(p, content.split(find).join(String(args.replace ?? '')));
      return { result: `✅ فایل ${p} ویرایش شد.` };
    }
    case 'delete_file': {
      await vfs.remove(String(args.path ?? ''));
      return { result: `🗑 «${String(args.path)}» حذف شد.` };
    }
    case 'run_shell': {
      const r = await exec(String(args.command ?? ''), cwd);
      const out = [r.stdout, r.stderr].filter(Boolean).join('\n').trim();
      return { result: out || '(بدون خروجی)', cwd: r.cwd };
    }
    default:
      return { result: `ابزار ناشناخته: ${name}` };
  }
}
