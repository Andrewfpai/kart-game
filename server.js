// Kart Racer party server
// - serves the game (the files in the "public" folder)
// - runs party rooms: one player creates a room and gets a 4-letter code, friends join with it
// - passes messages between the players in a room (it does not run the game itself)
// Start it with:  node server.js      (no "npm install" needed)

const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const PORT = Number(process.env.PORT) || 8080;
const ROOT = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };

/* ---------- web pages ---------- */
const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (url === '/kart-server') { // lets the game know it was opened from this server
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, version: 1 }));
  }
  const file = path.normalize(path.join(ROOT, url === '/' ? 'index.html' : url));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

/* ---------- party rooms ---------- */
const rooms = new Map(), clients = new Set();
let idCount = 0;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  // no 0/O or 1/I, easy to read out loud
function newCode() { let c; do { c = ''; for (let i = 0; i < 4; i++) c += LETTERS[crypto.randomInt(LETTERS.length)]; } while (rooms.has(c)); return c; }
const cleanName = n => String(n || 'Player').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12) || 'Player';
function sendMembers(room) {
  const list = room.members.map(c => ({ id: c.id, name: c.name }));
  for (const c of room.members) c.send({ t: 'members', list, host: room.host.id });
}

/* ---------- a tiny WebSocket connection (so no extra packages are needed) ---------- */
class Client {
  constructor(sock) {
    this.sock = sock; this.buf = Buffer.alloc(0); this.frag = null; this.id = 'p' + (++idCount).toString(36);
    this.room = null; this.name = 'Player'; this.alive = true; clients.add(this);
    sock.setNoDelay(true);
    sock.on('data', d => { this.buf = Buffer.concat([this.buf, d]); this.parse(); });
    sock.on('close', () => this.gone()); sock.on('error', () => this.gone());
  }
  parse() {
    while (this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1], op = b0 & 15, fin = b0 & 128, masked = b1 & 128;
      let len = b1 & 127, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) { this.sock.destroy(); return; }       // nothing in this game is that big
      const maskAt = off; if (masked) off += 4;
      if (this.buf.length < off + len) return;                  // wait for the rest
      let data = Buffer.from(this.buf.subarray(off, off + len));
      if (masked) { const m = this.buf.subarray(maskAt, maskAt + 4); for (let i = 0; i < data.length; i++) data[i] ^= m[i & 3]; }
      this.buf = this.buf.subarray(off + len);
      if (op === 8) { this.sock.end(); return; }               // close
      if (op === 9) { this.frame(data, 10); continue; }         // ping -> pong
      if (op === 1 || op === 0) {                               // text (possibly in pieces)
        this.frag = op === 1 ? data : Buffer.concat([this.frag || Buffer.alloc(0), data]);
        if (fin) { const text = this.frag.toString('utf8'); this.frag = null; this.onText(text); }
      }
    }
  }
  frame(data, op = 1) {
    if (this.sock.destroyed) return;
    const len = data.length; let head;
    if (len < 126) head = Buffer.from([128 | op, len]);
    else if (len < 65536) { head = Buffer.alloc(4); head[0] = 128 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[0] = 128 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
    this.sock.write(Buffer.concat([head, data]));
  }
  send(obj) { this.frame(Buffer.from(JSON.stringify(obj))); }
  onText(text) {
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'create') {
      this.leave(); this.name = cleanName(m.name);
      const room = { code: newCode(), host: this, members: [this] }; rooms.set(room.code, room); this.room = room;
      this.send({ t: 'welcome', id: this.id, code: room.code, host: this.id }); sendMembers(room);
      log(`${this.name} created party ${room.code}`); return;
    }
    if (m.t === 'join') {
      const room = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!room) return this.send({ t: 'error', msg: 'No party with that code. Check the code and try again.' });
      if (room.members.length >= 8) return this.send({ t: 'error', msg: 'That party is full (8 players).' });
      this.leave(); this.name = cleanName(m.name); room.members.push(this); this.room = room;
      this.send({ t: 'welcome', id: this.id, code: room.code, host: room.host.id }); sendMembers(room);
      log(`${this.name} joined party ${room.code}`); return;
    }
    if (m.t === 'leave') { this.leave(); return; }
    if (!this.room) return;
    m.from = this.id;                                          // pass everything else to the others in the room
    const out = Buffer.from(JSON.stringify(m));
    for (const c of this.room.members) if (c !== this) c.frame(out);
  }
  leave() {
    const room = this.room; if (!room) return;
    this.room = null; room.members = room.members.filter(c => c !== this);
    if (room.host === this) {                                  // host left: the party ends
      for (const c of room.members) { c.send({ t: 'hostleft' }); c.room = null; }
      rooms.delete(room.code); log(`party ${room.code} closed (host left)`);
    } else { for (const c of room.members) c.send({ t: 'left', id: this.id }); sendMembers(room); log(`${this.name} left party ${room.code}`); }
  }
  gone() { if (!this.alive) return; this.alive = false; clients.delete(this); this.leave(); }
}

server.on('upgrade', (req, sock) => {
  if (req.url.split('?')[0] !== '/ws' || String(req.headers.upgrade).toLowerCase() !== 'websocket' || !req.headers['sec-websocket-key']) { sock.destroy(); return; }
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  new Client(sock);
});
// a small "are you there?" every 25 s keeps connections through tunnels and routers from timing out
setInterval(() => { for (const c of clients) c.frame(Buffer.alloc(0), 9); }, 25000);

const log = msg => console.log(new Date().toTimeString().slice(0, 8) + '  ' + msg);
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.log(`\nPort ${PORT} is already in use. Is the server already running in another window?\n`);
  else console.log('Server error:', e.message);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  Kart Racer server is running.\n');
  console.log(`  On this PC open:            http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  Same Wi-Fi / network:       http://${a.address}:${PORT}`);
  console.log('\n  Keep this window open while you play. Close it (or press Ctrl+C) to stop the server.\n');
  if (process.env.OPEN_BROWSER && process.platform === 'win32') require('child_process').exec(`start "" http://localhost:${PORT}`);
});
