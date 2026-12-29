// Local server for trying the online table on this computer. It only answers to this computer, and rooms are lost when it stops.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash, randomBytes } = require('node:crypto');
const lobby = require('./lobby.js');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const PUBLIC = /^\/(index\.html|online\.html|styles\.css|(engine|sfx-data|audio|rangoli|view|online|cards|games|shaders|world|app)\.js|(assets|vendor)\/[\w-]+\.(png|jpg|woff2|js))$/;
const MAX_MESSAGE = 8192;

const zipped = new Map();
function serveFile(req, res) {
  const { pathname } = new URL(req.url, 'http://localhost');
  const file = pathname === '/' ? '/online.html' : pathname;
  if (!PUBLIC.test(file)) { res.writeHead(404).end('Not found'); return; }
  const at = path.join(__dirname, file);
  fs.stat(at, (missing, stat) => {
    if (missing) { res.writeHead(404).end('Not found'); return; }
    const etag = `"${stat.size}-${stat.mtimeMs}"`;
    const headers = { 'Content-Type': MIME[path.extname(file)], 'Cache-Control': 'no-cache', ETag: etag, Vary: 'Accept-Encoding', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers).end(); return; }
    const zip = /\.(js|css|html)$/.test(file) && /\bgzip\b/.test(req.headers['accept-encoding']);
    if (zip) headers['Content-Encoding'] = 'gzip';
    const kept = zipped.get(file);
    if (zip && kept && kept.etag === etag) { res.writeHead(200, headers).end(kept.body); return; }
    fs.readFile(at, (err, body) => {
      if (err) { res.writeHead(404).end('Not found'); return; }
      if (!zip) { res.writeHead(200, headers).end(body); return; }
      zlib.gzip(body, (_, small) => {
        zipped.set(file, { etag, body: small });
        res.writeHead(200, headers).end(small);
      });
    });
  });
}

function frame(op, body) {
  const n = body.length;
  const head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10);
  if (n >= 65536) { head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([head, body]);
}

function accept(req, socket, onText, onClose) {
  const key = req.headers['sec-websocket-key'];
  const sameSite = req.headers.origin === `http://${req.headers.host}`;
  if (!key || !sameSite || req.url !== '/live') { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return null; }
  const answer = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${answer}\r\n\r\n`);
  socket.setNoDelay(true);
  let buffer = Buffer.alloc(0);
  let alive = true;
  const beat = setInterval(() => {
    if (!alive) { socket.destroy(); return; }
    alive = false;
    socket.write(frame(9, Buffer.alloc(0)));
  }, 20000);
  socket.on('data', (chunk) => {
    alive = true;
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      const op = buffer[0] & 15;
      const code = buffer[1] & 127;
      const start = code === 126 ? 4 : 2;
      if (buffer.length < start) return;
      const n = code === 126 ? buffer.readUInt16BE(2) : code;
      if (code === 127 || n > MAX_MESSAGE || !(buffer[0] & 128) || !(buffer[1] & 128)) { socket.destroy(); return; }
      if (buffer.length < start + 4 + n) return;
      const mask = buffer.subarray(start, start + 4);
      const body = Buffer.from(buffer.subarray(start + 4, start + 4 + n).map((b, i) => b ^ mask[i % 4]));
      buffer = buffer.subarray(start + 4 + n);
      if (op === 8) { socket.end(frame(8, Buffer.alloc(0))); return; }
      if (op === 9) socket.write(frame(10, body));
      if (op === 1) onText(body.toString());
    }
  });
  socket.on('error', () => socket.destroy());
  socket.on('close', () => { clearInterval(beat); onClose(); });
  return (text) => { if (socket.writable) socket.write(frame(1, Buffer.from(text))); };
}

function start({ port = 8787, hostKey = randomBytes(16).toString('hex') } = {}) {
  const rooms = new Map();
  const conns = new Set();
  const { receive, tick, left } = lobby({ hostKey, rooms, conns });

  const server = http.createServer(serveFile);
  server.on('upgrade', (req, socket) => {
    const conn = { room: null, token: null, seen: 0 };
    const write = accept(req, socket, (text) => receive(conn, text), () => {
      conns.delete(conn);
      left(conn);
    });
    if (!write) return;
    conn.send = (message) => write(JSON.stringify(message));
    conn.pong = () => write('pong');
    conns.add(conn);
  });
  const clock = setInterval(() => rooms.forEach((room) => { if (room.due) tick(room); }), 200);
  server.on('close', () => clearInterval(clock));
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, rooms, hostKey, port: server.address().port }));
  });
}

module.exports = { start };

if (require.main === module) {
  start({ port: Number(process.env.PORT) || 8787, hostKey: process.env.HOST_KEY || undefined }).then(({ port, hostKey }) => {
    console.log(`Host link (keep it to yourself): http://localhost:${port}/#host=${hostKey}`);
    console.log(`Players open:                    http://localhost:${port}/`);
  }, (e) => {
    console.error(e.code === 'EADDRINUSE' ? 'That port is busy. Try: PORT=8788 node server.js' : e.message);
    process.exit(1);
  });
}
