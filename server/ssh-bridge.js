#!/usr/bin/env node
/**
 * پل SSH کدفا — CodeFa SSH Bridge
 * این اسکریپت را روی سرور (یا کامپیوتر خانگی) اجرا کن تا تب «ترمینال» اپ
 * بتواند بدون نیاز به ماژول نیتیو، یک ترمینال لینوکسی واقعی باز کند.
 *
 * نصب:   cd server && npm install
 * اجرا:  node ssh-bridge.js          (پورت پیش‌فرض: 8787 — با PORT=9000 عوضش کن)
 *
 * در اپ: تب ترمینال → SSH → آدرس پل: ws://IP-SERVER:8787
 * نکتهٔ امنیتی: روی اینترنت عمومی حتماً پشت HTTPS/WSS (مثل nginx یا cloudflared) بگذارش.
 */
'use strict';

const { WebSocketServer } = require('ws');
const { Client } = require('ssh2');

const PORT = parseInt(process.env.PORT || '8787', 10);
const wss = new WebSocketServer({ port: PORT, host: '0.0.0.0' });

console.log(`╔════════════════════════════════════════╗`);
console.log(`║  پل SSH کدفا روی ws://0.0.0.0:${PORT} فعال شد  ║`);
console.log(`╚════════════════════════════════════════╝`);

wss.on('connection', (ws, req) => {
  const peer = req.socket.remoteAddress;
  console.log(`[+] اتصال جدید از ${peer}`);
  let ssh = null;
  let stream = null;
  const send = (obj) => {
    try {
      ws.send(JSON.stringify(obj));
    } catch {}
  };

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'connect' && !ssh) {
      ssh = new Client();
      ssh
        .on('ready', () => {
          console.log(`[✓] SSH به ${msg.host} متصل شد`);
          ssh.shell({ term: 'xterm-256color', cols: msg.cols || 100, rows: msg.rows || 32 }, (err, s) => {
            if (err) return send({ type: 'error', data: String(err) });
            stream = s;
            send({ type: 'ready' });
            s.on('data', (d) => send({ type: 'data', data: d.toString('utf8') }));
            s.on('close', () => {
              send({ type: 'exit' });
              ws.close();
            });
          });
        })
        .on('error', (e) => send({ type: 'error', data: e.message }))
        .connect({
          host: msg.host,
          port: msg.port || 22,
          username: msg.username,
          password: msg.password || undefined,
          privateKey: msg.privateKey || undefined,
          readyTimeout: 15000,
        });
    } else if (msg.type === 'input' && stream) {
      stream.write(String(msg.data ?? ''));
    } else if (msg.type === 'resize' && stream) {
      stream.setWindow(msg.rows || 32, msg.cols || 100, 0, 0);
    }
  });

  ws.on('close', () => {
    console.log(`[-] قطع شد: ${peer}`);
    try {
      stream?.end();
      ssh?.end();
    } catch {}
  });
});
