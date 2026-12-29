// Who is connected to which room. Shared by server.js (this computer) and worker.js (Cloudflare).
const { createHash, randomBytes, randomInt, timingSafeEqual } = require('node:crypto');
const Room = require('./room.js');

const ID_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const digest = (text) => createHash('sha256').update(String(text)).digest();
const roomId = () => Array.from({ length: 6 }, () => ID_LETTERS[randomInt(ID_LETTERS.length)]).join('');

module.exports = function lobby({ hostKey, rooms, conns }) {
  const inRoom = (room) => [...conns.values()].filter((c) => c.room === room);
  const context = (room) => ({ online: new Set(inRoom(room).map((c) => c.token)), now: Date.now() });

  function show(room, to = inRoom(room), cue = true) {
    const ctx = context(room);
    to.forEach((c) => {
      const view = Room.viewFor(room, c.token, ctx);
      const { history } = view.state;
      view.state = { ...view.state, history: history.slice(c.seen) };
      if (!cue) view.cue = null;
      c.seen = history.length;
      c.send(view);
    });
  }

  function enter(conn, room, token) {
    Object.assign(conn, { room, token, seen: 0 });
    conn.send({ type: 'joined', room: room.id, token });
  }

  function receive(conn, text) {
    if (text === 'ping') { conn.pong(); return; }
    try {
      const msg = Object(JSON.parse(text));
      if (msg.type === 'create' || msg.type === 'join' || msg.type === 'rejoin') {
        if (conn.room) throw new Error('You are already in a room.');
        const token = randomBytes(16).toString('hex');
        if (msg.type === 'create') {
          if (!timingSafeEqual(digest(msg.key), digest(hostKey))) throw new Error('Only the host can create a room. Open your host link again.');
          let id = roomId();
          while (rooms.has(id)) id = roomId();
          const room = Room.create({ id, token, name: msg.name, settings: Object(msg.settings) });
          rooms.set(id, room);
          enter(conn, room, token);
          show(room);
          return;
        }
        const room = rooms.get(String(msg.room).trim().toUpperCase());
        if (!room) throw new Error('No room has that ID. Check it with your host.');
        if (msg.type === 'rejoin') {
          if (!room.members.some((m) => m.token === msg.token)) throw new Error('Your old seat was not found. Join again with your name.');
          enter(conn, room, msg.token);
          show(room, undefined, false);
          return;
        }
        Room.join(room, { token, name: msg.name });
        enter(conn, room, token);
        show(room);
        return;
      }
      if (!conn.room) throw new Error('Join a room first.');
      const said = Room.act(conn.room, conn.token, msg, context(conn.room));
      if (said) inRoom(conn.room).forEach((c) => c.send(said));
      else show(conn.room);
    } catch (e) {
      conn.send({ type: 'error', message: e instanceof SyntaxError ? 'That message could not be read.' : e.message });
    }
  }

  function tick(room) {
    let moved = false;
    for (let i = 0; i < 20 && Room.tick(room, Date.now(), context(room).online); i++) { show(room); moved = true; }
    return moved;
  }

  const left = (conn) => { if (conn.room) show(conn.room, undefined, false); };

  return { receive, tick, left };
};
