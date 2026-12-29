// The online table on Cloudflare. One Durable Object holds every room, so a room survives restarts and sleeps between moves.
import { DurableObject } from 'cloudflare:workers';
import lobby from './lobby.js';
import Room from './room.js';

const MAX_MESSAGE = 8192;
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

export class Tables extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rooms = new Map();
    this.conns = new Map();
    this.alarmAt = null;
    // Without a HOST_KEY secret nobody can create a room.
    this.lobby = lobby({ hostKey: env.HOST_KEY || crypto.randomUUID(), rooms: this.rooms, conns: this.conns });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      for (const [id, { room, at }] of await ctx.storage.list()) {
        if (Date.now() - at > KEEP_MS) await ctx.storage.delete(id);
        else this.rooms.set(id, room);
      }
      this.alarmAt = await ctx.storage.getAlarm();
      ctx.getWebSockets().forEach((ws) => this.track(ws, ws.deserializeAttachment()));
    });
  }

  track(ws, saved) {
    const conn = { room: null, token: null, seen: 0, ...saved };
    conn.room = this.rooms.get(conn.room) || null;
    conn.send = (message) => { try { ws.send(JSON.stringify(message)); } catch {} };
    conn.pong = () => ws.send('pong');
    this.conns.set(ws, conn);
    return conn;
  }

  fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    this.track(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async settle(room) {
    if (room) {
      this.lobby.tick(room);
      this.conns.forEach((conn, ws) => { if (conn.room === room) ws.serializeAttachment({ room: room.id, token: conn.token, seen: conn.seen }); });
      this.ctx.storage.put(room.id, { room, at: Date.now() });
    }
    const next = Math.min(...[...this.rooms.values()].map((r) => Room.wakeAt(r) ?? Infinity));
    if (next === (this.alarmAt ?? Infinity)) return;
    this.alarmAt = next === Infinity ? null : next;
    await (this.alarmAt ? this.ctx.storage.setAlarm(next) : this.ctx.storage.deleteAlarm());
  }

  async webSocketMessage(ws, text) {
    const conn = this.conns.get(ws);
    if (typeof text !== 'string' || text.length > MAX_MESSAGE) { ws.close(1009, 'Too long'); return; }
    this.lobby.receive(conn, text);
    if (conn.room) await this.settle(conn.room);
  }

  async webSocketClose(ws) {
    const conn = this.conns.get(ws);
    this.conns.delete(ws);
    try { ws.close(); } catch {}
    if (!conn) return;
    this.lobby.left(conn);
    if (conn.room) await this.settle(conn.room);
  }

  webSocketError(ws) { return this.webSocketClose(ws); }

  async alarm() {
    this.alarmAt = null;
    for (const room of this.rooms.values()) if (room.due && Date.now() >= Room.wakeAt(room)) await this.settle(room);
    await this.settle();
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/live') {
      if (request.headers.get('Upgrade') !== 'websocket' || request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
      return env.TABLES.get(env.TABLES.idFromName('tables')).fetch(request);
    }
    if (url.pathname === '/') return env.ASSETS.fetch(new Request(new URL('/online.html', url), request));
    return new Response('Not found', { status: 404 });
  },
};
