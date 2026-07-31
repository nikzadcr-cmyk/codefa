// کلاینت SSH از طریق پل WebSocket (server/ssh-bridge.js)
// این روش بدون نیاز به ماژول نیتیو روی Expo Go و وب کار می‌کند.

export interface SshConnectOptions {
  bridgeUrl: string; // مثل ws://server:8787 یا wss://bridge.example.com
  host: string;
  port: number;
  username: string;
  password: string;
}

export interface SshEvents {
  onData: (data: string) => void;
  onReady: () => void;
  onError: (message: string) => void;
  onClose: () => void;
}

export interface SshSession {
  send: (data: string) => void;
  close: () => void;
}

export function connectSsh(opts: SshConnectOptions, events: SshEvents): SshSession {
  const ws = new WebSocket(opts.bridgeUrl);
  let opened = false;

  const timeout = setTimeout(() => {
    if (!opened) {
      events.onError('اتصال به پل برقرار نشد — آدرس bridge و پورت را بررسی کن (۸ ثانیه مهلت).');
      try {
        ws.close();
      } catch {}
    }
  }, 8000);

  ws.onopen = () => {
    opened = true;
    clearTimeout(timeout);
    ws.send(
      JSON.stringify({
        type: 'connect',
        host: opts.host,
        port: opts.port || 22,
        username: opts.username,
        password: opts.password,
      }),
    );
  };

  ws.onmessage = (ev) => {
    let msg: any;
    try {
      msg = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    if (msg.type === 'ready') events.onReady();
    else if (msg.type === 'data') events.onData(String(msg.data ?? ''));
    else if (msg.type === 'error') events.onError(String(msg.data ?? 'خطای ناشناخته'));
    else if (msg.type === 'exit') events.onClose();
  };

  ws.onerror = () => {
    clearTimeout(timeout);
    events.onError('خطای اتصال WebSocket — آیا ssh-bridge روی سرور اجراست؟');
  };

  ws.onclose = () => {
    clearTimeout(timeout);
    events.onClose();
  };

  return {
    send: (data) => {
      try {
        ws.send(JSON.stringify({ type: 'input', data }));
      } catch {}
    },
    close: () => {
      try {
        ws.close();
      } catch {}
    },
  };
}

/** پاک‌سازی کدهای ANSI برای نمایش ساده در اپ */
export function stripAnsi(s: string): string {
  return s
    .replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '')
    .replace(/\x1b\][^\x07]*\x07/g, '')
    .replace(/\x1b[()#][0-9A-B]/g, '')
    .replace(/[\x00-\x08\x0B-\x1F]/g, '');
}
