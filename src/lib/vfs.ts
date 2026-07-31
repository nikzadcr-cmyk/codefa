// فایل‌سیستم مجازی کدفا — روی موبایل و وب یکسان کار می‌کند
// مسیرها POSIX مانند و از ریشه شروع می‌شوند: /src/app.ts
import { kv } from './kv';

const INDEX_KEY = 'codefa.fs.index.v1';
const FILE_PREFIX = 'codefa.fs.file.';

interface Index {
  files: Record<string, { size: number; updatedAt: number }>;
  dirs: Record<string, { updatedAt: number }>;
}

let cache: Index | null = null;

export function norm(path: string): string {
  const parts = path.replace(/\\/g, '/').split('/').filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return '/' + out.join('/');
}

export function join(base: string, name: string): string {
  return norm(base + '/' + name);
}

export function parent(path: string): string {
  const parts = norm(path).split('/').filter(Boolean);
  parts.pop();
  return '/' + parts.join('/');
}

export function basename(path: string): string {
  const parts = norm(path).split('/').filter(Boolean);
  return parts[parts.length - 1] ?? '/';
}

async function load(): Promise<Index> {
  if (cache) return cache;
  try {
    const raw = await kv.get(INDEX_KEY);
    cache = raw ? (JSON.parse(raw) as Index) : { files: {}, dirs: { '/': { updatedAt: Date.now() } } };
    if (!cache!.dirs['/']) cache!.dirs['/'] = { updatedAt: Date.now() };
  } catch {
    cache = { files: {}, dirs: { '/': { updatedAt: Date.now() } } };
  }
  return cache!;
}

async function save(idx: Index): Promise<void> {
  cache = idx;
  await kv.set(INDEX_KEY, JSON.stringify(idx));
}

export interface FsNode {
  path: string;
  name: string;
  type: 'file' | 'dir';
  size: number;
  updatedAt: number;
}

export async function list(path = '/'): Promise<FsNode[]> {
  const p = norm(path);
  const idx = await load();
  const prefix = p === '/' ? '/' : p + '/';
  const depthAfter = (full: string) => full.slice(prefix.length).split('/').filter(Boolean).length;
  const nodes: FsNode[] = [];
  for (const d of Object.keys(idx.dirs)) {
    if (d !== p && d.startsWith(prefix) && depthAfter(d) === 1) {
      nodes.push({ path: d, name: basename(d), type: 'dir', size: 0, updatedAt: idx.dirs[d].updatedAt });
    }
  }
  for (const f of Object.keys(idx.files)) {
    if (f.startsWith(prefix) && depthAfter(f) === 1) {
      nodes.push({ path: f, name: basename(f), type: 'file', size: idx.files[f].size, updatedAt: idx.files[f].updatedAt });
    }
  }
  nodes.sort((a, b) =>
    a.type === b.type ? a.name.localeCompare(b.name, 'fa') : a.type === 'dir' ? -1 : 1,
  );
  return nodes;
}

export async function exists(path: string): Promise<boolean> {
  const p = norm(path);
  const idx = await load();
  return p === '/' || !!idx.files[p] || !!idx.dirs[p];
}

export async function isDir(path: string): Promise<boolean> {
  const p = norm(path);
  const idx = await load();
  return p === '/' || !!idx.dirs[p];
}

export async function isFile(path: string): Promise<boolean> {
  const idx = await load();
  return !!idx.files[norm(path)];
}

export async function readFile(path: string): Promise<string | null> {
  const p = norm(path);
  const idx = await load();
  if (!idx.files[p]) return null;
  return kv.get(FILE_PREFIX + p);
}

export async function writeFile(path: string, content: string): Promise<void> {
  const p = norm(path);
  const idx = await load();
  let acc = '';
  for (const part of parent(p).split('/').filter(Boolean)) {
    acc += '/' + part;
    idx.dirs[acc] = idx.dirs[acc] ?? { updatedAt: Date.now() };
  }
  idx.files[p] = { size: content.length, updatedAt: Date.now() };
  await save(idx);
  await kv.set(FILE_PREFIX + p, content);
}

export async function mkdir(path: string): Promise<void> {
  const p = norm(path);
  const idx = await load();
  let acc = '';
  for (const part of p.split('/').filter(Boolean)) {
    acc += '/' + part;
    idx.dirs[acc] = idx.dirs[acc] ?? { updatedAt: Date.now() };
  }
  await save(idx);
}

export async function remove(path: string): Promise<void> {
  const p = norm(path);
  const idx = await load();
  const prefix = p + '/';
  for (const f of Object.keys(idx.files)) {
    if (f === p || f.startsWith(prefix)) {
      delete idx.files[f];
      await kv.del(FILE_PREFIX + f);
    }
  }
  for (const d of Object.keys(idx.dirs)) {
    if (d !== '/' && (d === p || d.startsWith(prefix))) delete idx.dirs[d];
  }
  await save(idx);
}

export async function move(src: string, dst: string): Promise<void> {
  const s = norm(src);
  const d = norm(dst);
  if (await isFile(s)) {
    const content = (await readFile(s)) ?? '';
    await remove(s);
    await writeFile(d, content);
    return;
  }
  const idx = await load();
  const prefix = s + '/';
  const files = Object.keys(idx.files).filter((f) => f.startsWith(prefix));
  const dirs = Object.keys(idx.dirs).filter((x) => x.startsWith(prefix));
  for (const f of files) {
    const content = (await readFile(f)) ?? '';
    await writeFile(d + f.slice(s.length), content);
  }
  for (const dir of dirs) await mkdir(d + dir.slice(s.length));
  await remove(s);
}

export async function copy(src: string, dst: string): Promise<void> {
  const s = norm(src);
  const d = norm(dst);
  if (await isFile(s)) {
    await writeFile(d, (await readFile(s)) ?? '');
    return;
  }
  const idx = await load();
  const prefix = s + '/';
  await mkdir(d);
  for (const dir of Object.keys(idx.dirs).filter((x) => x.startsWith(prefix))) {
    await mkdir(d + dir.slice(s.length));
  }
  for (const f of Object.keys(idx.files).filter((x) => x.startsWith(prefix))) {
    await writeFile(d + f.slice(s.length), (await readFile(f)) ?? '');
  }
}

export async function listAll(): Promise<string[]> {
  const idx = await load();
  return Object.keys(idx.files).sort();
}

export async function reset(): Promise<void> {
  const idx = await load();
  for (const f of Object.keys(idx.files)) await kv.del(FILE_PREFIX + f);
  await save({ files: {}, dirs: { '/': { updatedAt: Date.now() } } });
  await seedIfEmpty();
}

/** پروژهٔ نمونه برای شروع */
export async function seedIfEmpty(): Promise<void> {
  const idx = await load();
  if (Object.keys(idx.files).length > 0) return;
  await writeFile(
    '/README.md',
    `# به کدفا خوش آمدی 🇮🇷

کدفا یک ایجنت کدنویسی فارسی روی موبایل است — مثل Cursor، اما توی جیبت!

## شروع سریع
1. از تب «تنظیمات» کلید API را وارد کن (OpenAI، OpenRouter یا سرور سازگار با OpenAI).
2. در تب «گفتگو» به کدفا بگو چه چیزی بسازد — فایل‌ها را واقعاً می‌سازد و ویرایش می‌کند.
3. در تب «ترمینال» با شل داخلی کار کن یا با SSH به سرورت وصل شو.

- فضای کاری: همین فایل‌سیستمی که می‌بینی.
`,
  );
  await writeFile(
    '/examples/hello.js',
    `// نمونه: سلام از کدفا
function greet(name = "دنیا") {
  console.log(\`سلام \${name}! 👋\`);
}

greet("کدفا");
`,
  );
  await writeFile(
    '/examples/landing.html',
    `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>صفحهٔ نمونهٔ کدفا</title>
  <style>
    body { font-family: Tahoma; background: #0b0f17; color: #e7ecf5;
           display: grid; place-items: center; min-height: 100vh; margin: 0; }
    .card { background: #141b2e; border: 1px solid #252e48; border-radius: 22px;
            padding: 40px; text-align: center; }
    h1 { color: #7c5cff; }
  </style>
</head>
<body>
  <div class="card">
    <h1>کدفا 💜</h1>
    <p>این صفحه را ایجنت کدفا ساخته است.</p>
  </div>
</body>
</html>
`,
  );
}
