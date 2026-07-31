// شل داخلی کدفا — دستورات پایه روی فایل‌سیستم مجازی
import * as vfs from '@/lib/vfs';

export interface ExecResult {
  stdout?: string;
  stderr?: string;
  cwd?: string;
  clear?: boolean;
}

const HELP = `دستورات شل کدفا:
  pwd                    مسیر فعلی
  ls [مسیر]              لیست فایل‌ها       ll  → با اندازه و تاریخ
  cd <مسیر>              تغییر پوشه
  cat <فایل...>          نمایش محتوا
  echo متن > فایل        نوشتن در فایل      echo متن >> فایل → افزودن
  touch <فایل>           ساخت فایل خالی
  mkdir [-p] <پوشه>      ساخت پوشه
  rm [-r] <مسیر>         حذف
  cp [-r] مبدأ مقصد      کپی               mv مبدأ مقصد → انتقال
  head/tail [-n N] فایل  چند خط اول/آخر
  wc <فایل>              شمارش خط/کلمه/حرف
  date                   تاریخ و ساعت
  clear                  پاک‌کردن صفحه
  help                   همین راهنما
💡 برای ترمینال واقعی لینوکس از حالت SSH همین تب استفاده کن.`;

function tokenize(input: string): string[] {
  const m = input.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
  return m.map((t) => t.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1'));
}

function resolve(cwd: string, p?: string): string {
  if (!p) return cwd;
  if (p === '~') return '/';
  if (p.startsWith('~')) return vfs.norm('/' + p.slice(1));
  if (p.startsWith('/')) return vfs.norm(p);
  return vfs.norm(cwd + '/' + p);
}

const fmtSize = (n: number) =>
  n < 1024 ? `${n}B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)}K` : `${(n / 1024 / 1024).toFixed(1)}M`;

export async function exec(input: string, cwd: string): Promise<ExecResult> {
  const raw = input.trim();
  if (!raw) return {};
  const tokens = tokenize(raw);
  const [cmd, ...rest] = tokens;
  const cwdNow = cwd || '/';

  switch (cmd) {
    case 'help':
    case 'راهنما':
      return { stdout: HELP };

    case 'pwd':
      return { stdout: cwdNow };

    case 'whoami':
      return { stdout: 'codefa-user' };

    case 'uname':
      return { stdout: 'CodeFa Shell 1.0 (mobile)' };

    case 'date':
      return { stdout: new Date().toLocaleString('fa-IR') };

    case 'clear':
      return { clear: true };

    case 'exit':
      return { stdout: 'از تب دیگری استفاده کن؛ شل این‌جا می‌ماند 🙂' };

    case 'cd': {
      const target = rest[0] ? resolve(cwdNow, rest[0]) : '/';
      if (!(await vfs.isDir(target))) return { stderr: `cd: پوشه‌ای به نام «${rest[0] ?? ''}» نیست` };
      return { cwd: target };
    }

    case 'ls':
    case 'll':
    case 'la': {
      const target = rest[0] && !rest[0].startsWith('-') ? resolve(cwdNow, rest[0]) : cwdNow;
      if (!(await vfs.exists(target))) return { stderr: `ls: «${rest[0]}» پیدا نشد` };
      if (await vfs.isFile(target)) return { stdout: vfs.basename(target) };
      const nodes = await vfs.list(target);
      if (!nodes.length) return { stdout: '(خالی)' };
      if (cmd === 'ls')
        return { stdout: nodes.map((n) => (n.type === 'dir' ? n.name + '/' : n.name)).join('  ') };
      return {
        stdout: nodes
          .map((n) => {
            const d = new Date(n.updatedAt).toLocaleDateString('fa-IR');
            return `${n.type === 'dir' ? 'd' : '-'}  ${n.type === 'dir' ? '  -' : fmtSize(n.size).padStart(6)}  ${d}  ${n.name}${n.type === 'dir' ? '/' : ''}`;
          })
          .join('\n'),
      };
    }

    case 'cat': {
      if (!rest.length) return { stderr: 'cat: نام فایل را بده' };
      const parts: string[] = [];
      for (const f of rest) {
        const p = resolve(cwdNow, f);
        const content = await vfs.readFile(p);
        if (content === null) return { stderr: `cat: «${f}» پیدا نشد` };
        parts.push(content);
      }
      return { stdout: parts.join('\n') };
    }

    case 'head':
    case 'tail': {
      let n = 10;
      let file = '';
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === '-n') {
          n = parseInt(rest[i + 1] ?? '10', 10) || 10;
          i++;
        } else file = rest[i];
      }
      if (!file) return { stderr: `${cmd}: نام فایل را بده` };
      const content = await vfs.readFile(resolve(cwdNow, file));
      if (content === null) return { stderr: `${cmd}: «${file}» پیدا نشد` };
      const lines = content.split('\n');
      return { stdout: (cmd === 'head' ? lines.slice(0, n) : lines.slice(-n)).join('\n') };
    }

    case 'wc': {
      if (!rest[0]) return { stderr: 'wc: نام فایل را بده' };
      const content = await vfs.readFile(resolve(cwdNow, rest[0]));
      if (content === null) return { stderr: `wc: «${rest[0]}» پیدا نشد` };
      const lines = content.split('\n').length;
      const words = content.split(/\s+/).filter(Boolean).length;
      return { stdout: `${lines} خط، ${words} کلمه، ${content.length} نویسه` };
    }

    case 'echo': {
      const gt = rest.indexOf('>');
      const ggt = rest.indexOf('>>');
      const cut = gt >= 0 ? gt : ggt >= 0 ? ggt : -1;
      const text = (cut >= 0 ? rest.slice(0, cut) : rest).join(' ');
      if (cut < 0) return { stdout: text };
      const file = rest[cut + 1];
      if (!file) return { stderr: 'echo: نام فایل بعد از > را بده' };
      const p = resolve(cwdNow, file);
      if (ggt >= 0) {
        const prev = (await vfs.readFile(p)) ?? '';
        await vfs.writeFile(p, prev + (prev && !prev.endsWith('\n') ? '\n' : '') + text + '\n');
      } else {
        await vfs.writeFile(p, text + '\n');
      }
      return {};
    }

    case 'touch': {
      if (!rest[0]) return { stderr: 'touch: نام فایل را بده' };
      const p = resolve(cwdNow, rest[0]);
      if (!(await vfs.isFile(p))) await vfs.writeFile(p, '');
      return {};
    }

    case 'mkdir': {
      const dir = rest.find((r) => !r.startsWith('-'));
      if (!dir) return { stderr: 'mkdir: نام پوشه را بده' };
      await vfs.mkdir(resolve(cwdNow, dir));
      return {};
    }

    case 'rm': {
      const recursive = rest.some((r) => r.startsWith('-') && (r.includes('r') || r.includes('f')));
      const target = rest.find((r) => !r.startsWith('-'));
      if (!target) return { stderr: 'rm: مسیر را بده' };
      const p = resolve(cwdNow, target);
      if (!(await vfs.exists(p))) return { stderr: `rm: «${target}» پیدا نشد` };
      if ((await vfs.isDir(p)) && !recursive)
        return { stderr: `rm: «${target}» پوشه است — برای حذف: rm -r ${target}` };
      await vfs.remove(p);
      return {};
    }

    case 'cp':
    case 'mv': {
      const [src, dst] = rest.filter((r) => !r.startsWith('-'));
      if (!src || !dst) return { stderr: `${cmd}: مبدأ و مقصد را بده` };
      const sp = resolve(cwdNow, src);
      if (!(await vfs.exists(sp))) return { stderr: `${cmd}: «${src}» پیدا نشد` };
      const dp = resolve(cwdNow, dst);
      if (cmd === 'cp') await vfs.copy(sp, dp);
      else await vfs.move(sp, dp);
      return {};
    }

    case 'git':
      return {
        stderr:
          '⚠️ در شل داخلی، git شبیه‌سازی نمی‌شود. برای git واقعی: از حالت SSH همین تب به سرورت وصل شو، یا پروژه را از سرور ریپوی گیت‌هاب بگیر.',
      };

    case 'code':
      return { stdout: 'فایل را از تب «فایل‌ها» باز کن ✏️' };

    default:
      return { stderr: `دستور ناشناخته: «${cmd}» — برای راهنما «help» بنویس` };
  }
}
