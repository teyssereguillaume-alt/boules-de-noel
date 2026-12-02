// Serveur du jeu en ligne : il sert les fichiers du jeu (dossier dist/) ET relaie les messages
// entre l'hôte et l'invité d'une partie (WebSocket sur /ws). Aucune logique de jeu ici.
// Lancement : npm run build && npm start   (port : variable PORT, 8080 par défaut)
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const PORT = Number(process.env.PORT) || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wasm': 'application/wasm',
};

// ---------------------------------------------------------------- fichiers statiques
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end(`ok · ${rooms.size} partie(s)`);
      return;
    }
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = join(ROOT, path);
    if (!file.startsWith(ROOT)) throw new Error('interdit');
    const st = await stat(file).catch(() => null);
    if (!st || st.isDirectory()) file = join(st ? file : ROOT, 'index.html');
    const body = await readFile(file);
    const type = TYPES[extname(file)] || 'application/octet-stream';
    const cache = file.includes(`${join('dist', 'assets')}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'content-type': type, 'cache-control': cache });
    res.end(body);
  } catch (e) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Introuvable. Avez-vous lancé « npm run build » ?');
  }
});

// ---------------------------------------------------------------- parties (salons à code)
const rooms = new Map(); // code -> { host, guest }
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() {
  for (let n = 0; n < 1000; n++) {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)];
    if (!rooms.has(c)) return c;
  }
  return String(Date.now()).slice(-4);
}
const send = (ws, obj) => {
  if (ws && ws.readyState === 1) ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
};

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4 * 1024 * 1024 });
wss.on('connection', (ws) => {
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw) => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch (e) {
      return;
    }
    if (m.t === 'host') {
      leave(ws);
      const code = newCode();
      rooms.set(code, { host: ws, guest: null });
      ws.room = code;
      ws.role = 'host';
      send(ws, { t: 'room', code });
    } else if (m.t === 'join') {
      const room = rooms.get(String(m.code || '').toUpperCase());
      if (!room) return send(ws, { t: 'error', msg: 'Aucune partie avec ce code.' });
      if (room.guest && room.guest.readyState === 1) return send(ws, { t: 'error', msg: 'Cette partie est déjà complète.' });
      leave(ws);
      room.guest = ws;
      ws.room = String(m.code).toUpperCase();
      ws.role = 'guest';
      send(ws, { t: 'joined', code: ws.room });
      send(room.host, { t: 'peer-joined' });
    } else if (m.t === 'msg') {
      // relais vers l'autre joueur, sans relire le contenu
      const room = rooms.get(ws.room);
      if (!room) return;
      const other = ws.role === 'host' ? room.guest : room.host;
      send(other, raw.toString());
    }
  });
  ws.on('close', () => leave(ws));
});

function leave(ws) {
  const room = rooms.get(ws.room);
  if (!room) return;
  if (ws.role === 'host') {
    send(room.guest, { t: 'peer-left' });
    if (room.guest) room.guest.room = null;
    rooms.delete(ws.room);
  } else if (room.guest === ws) {
    room.guest = null;
    send(room.host, { t: 'peer-left' });
  }
  ws.room = null;
}

// battement de cœur : coupe les connexions mortes, garde les autres éveillées
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) {
      ws.terminate();
      continue;
    }
    ws.alive = false;
    ws.ping();
  }
}, 25000);

server.listen(PORT, () => console.log(`🎄 Les Boules de Noël — serveur prêt sur le port ${PORT} (jeu : http://localhost:${PORT}, parties en ligne : /ws)`));
