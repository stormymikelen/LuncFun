// Lunc Fun Smiley Run — Telegram game server (Cosmos-Bot)
// No dependencies. Node 18+.
// Serves the game, answers /play in groups, and saves scores in Telegram's native leaderboard.

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TOKEN = process.env.BOT_TOKEN;                     // token from BotFather
const GAME = process.env.GAME_SHORT_NAME || 'luncfun';   // short name given to /newgame
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, ''); // e.g. https://luncfun.onrender.com
const PORT = +process.env.PORT || 3000;
const MODE = (process.env.MODE || 'polling').toLowerCase(); // "polling", "webhook" or "none"

if (!TOKEN || !PUBLIC_URL.startsWith('https://')) {
  console.error('Missing settings: set BOT_TOKEN and PUBLIC_URL (https://...)');
  process.exit(1);
}

const API = `https://api.telegram.org/bot${TOKEN}/`;
const SECRET = crypto.createHash('sha256').update('luncfun:' + TOKEN).digest();
const HOOK_PATH = '/tg/' + crypto.createHash('sha256').update('hook:' + TOKEN).digest('hex').slice(0, 24);
const HOOK_SECRET = crypto.createHash('sha256').update('hooksecret:' + TOKEN).digest('hex').slice(0, 48);
const MAX_SCORE = 20000000;         // well above what 20 stages + bonus stages can give (about 2 million)
const LINK_TTL = 6 * 3600 * 1000;   // a game link stays valid 6 hours
const GAME_FILE = [path.join(__dirname, 'index.html'), path.join(__dirname, 'public', 'index.html')].find(f => fs.existsSync(f));
if (!GAME_FILE) { console.error('index.html not found next to server.js'); process.exit(1); }
const GAME_HTML = fs.readFileSync(GAME_FILE);

async function tg(method, params) {
  const r = await fetch(API + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description || 'Telegram error');
  return j.result;
}

// ---- signed game links: the page can only post scores for the player who opened it
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sign = d => crypto.createHmac('sha256', SECRET).update(d).digest('base64url');
function verify(d, s) {
  if (typeof d !== 'string' || typeof s !== 'string' || d.length > 400) return null;
  if (!same(s, sign(d))) return null;
  try {
    const o = JSON.parse(Buffer.from(d, 'base64url').toString());
    return Date.now() - o.t < LINK_TTL ? o : null;
  } catch { return null; }
}
function gameUrl(cq) {
  const o = { u: cq.from.id, t: Date.now() };
  if (cq.inline_message_id) o.i = cq.inline_message_id;
  else { o.c = cq.message.chat.id; o.m = cq.message.message_id; }
  const d = Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${PUBLIC_URL}/?d=${d}&s=${sign(d)}`;
}
const target = o => (o.i ? { inline_message_id: o.i } : { chat_id: o.c, message_id: o.m });

// ---- Telegram updates
async function onUpdate(u) {
  const msg = u.message;
  if (msg && typeof msg.text === 'string') {
    const cmd = msg.text.trim().split(/[\s@]/)[0].toLowerCase();
    if (cmd === '/play' || cmd === '/game') {
      await tg('sendGame', { chat_id: msg.chat.id, game_short_name: GAME });
    }
    if (cmd === '/smileyrace' || cmd === '/srace') await openRace(msg.chat.id);
  }
  if (u.callback_query) {
    const cq = u.callback_query;
    if (cq.game_short_name === GAME) {
      await tg('answerCallbackQuery', { callback_query_id: cq.id, url: gameUrl(cq) });
    } else {
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
    }
  }
  if (u.inline_query) { // lets anyone type @YourBot in any chat to share the game
    await tg('answerInlineQuery', {
      inline_query_id: u.inline_query.id,
      results: [{ type: 'game', id: 'luncfun', game_short_name: GAME }],
      cache_time: 300,
    });
  }
}
// ---- Smiley Race rooms: the bot only posts a link with a random code, valid 1 hour.
// The game connects players device to device; nothing about rooms or players is stored here.
const lastRace = new Map(); // chat id -> time of last room (memory only, 1 room per 30 s per chat)
async function openRace(chatId) {
  const now = Date.now();
  if (now - (lastRace.get(chatId) || 0) < 30000) return;
  lastRace.set(chatId, now);
  setTimeout(() => { if (lastRace.get(chatId) === now) lastRace.delete(chatId); }, 30000).unref();
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (const b of crypto.randomBytes(5)) code += abc[b % abc.length];
  const exp = Math.floor(now / 1000) + 3600;
  const url = `${PUBLIC_URL}/?room=${code}-${exp.toString(36)}`;
  const until = new Date(exp * 1000).toISOString().slice(11, 16);
  const m = await tg('sendMessage', {
    chat_id: chatId,
    text: `🏁 Smiley Race room ${code} is open for 1 hour (until ${until} UTC).\nUp to 8 players race live on the same level: first to the rocket wins. The first player in hosts the room.\nPlayers connect device to device: nothing is stored. Just for fun, no prizes.`,
    reply_markup: { inline_keyboard: [[{ text: '🏁 Join the race', url }]] },
  });
  setTimeout(() => {
    tg('editMessageText', { chat_id: chatId, message_id: m.message_id, text: `🏁 Smiley Race room ${code} has closed. Type /smileyrace for a new one.` }).catch(() => {});
  }, 3600 * 1000).unref();
}
const handle = u => onUpdate(u).catch(e => console.error('update error:', e.message));

async function poll() {
  try { await tg('deleteWebhook', {}); } catch (e) { console.error('deleteWebhook:', e.message); }
  let offset = 0;
  console.log('Polling Telegram for updates…');
  for (;;) {
    try {
      const ups = await tg('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'callback_query', 'inline_query'] });
      for (const u of ups) { offset = u.update_id + 1; handle(u); }
    } catch (e) {
      console.error('polling error:', e.message);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

// ---- HTTP server
const lastScore = new Map(); // simple anti-spam: 1 score every 5 s per player (kept in memory 5 s only, no database)
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readBody(req, limit = 4096) {
  return new Promise((ok, ko) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > limit) { ko(new Error('too big')); req.destroy(); } });
    req.on('end', () => ok(b));
    req.on('error', ko);
  });
}

http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, PUBLIC_URL); } // a malformed address must never stop the server
  catch { res.writeHead(400); return res.end('Bad request'); }
  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Strict-Transport-Security': 'max-age=31536000',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      });
      return res.end(GAME_HTML);
    }

    if (req.method === 'POST' && url.pathname === '/score') {
      let body;
      try { body = JSON.parse(await readBody(req)) || {}; } catch { return json(res, 400, { ok: false, error: 'Bad request' }); }
      const o = verify(body.d, body.s);
      if (!o) return json(res, 403, { ok: false, error: 'Invalid or expired game link' });
      const score = Math.floor(Number(body.score));
      if (!Number.isFinite(score) || score < 0 || score > MAX_SCORE) return json(res, 400, { ok: false, error: 'Bad score' });
      const now = Date.now();
      if (now - (lastScore.get(o.u) || 0) < 5000) return json(res, 429, { ok: false, error: 'Too fast' });
      lastScore.set(o.u, now);
      setTimeout(() => { if (lastScore.get(o.u) === now) lastScore.delete(o.u); }, 5000).unref();
      try {
        await tg('setGameScore', { user_id: o.u, score, ...target(o), force: false });
        return json(res, 200, { ok: true, newBest: true });
      } catch (e) {
        if (/SCORE_NOT_MODIFIED/i.test(e.message)) return json(res, 200, { ok: true, newBest: false });
        throw e;
      }
    }

    if (req.method === 'GET' && url.pathname === '/highscores') {
      const o = verify(url.searchParams.get('d'), url.searchParams.get('s'));
      if (!o) return json(res, 403, { ok: false });
      const list = await tg('getGameHighScores', { user_id: o.u, ...target(o) });
      return json(res, 200, {
        ok: true,
        scores: list.map(h => ({
          position: h.position,
          name: [h.user.first_name, h.user.last_name].filter(Boolean).join(' ') || h.user.username || 'Player',
          score: h.score,
          me: h.user.id === o.u,
        })),
      });
    }

    if (req.method === 'POST' && MODE === 'webhook' && url.pathname === HOOK_PATH) {
      if (!same(req.headers['x-telegram-bot-api-secret-token'] || '', HOOK_SECRET)) { res.writeHead(403); return res.end(); }
      const u = JSON.parse(await readBody(req, 1e6));
      res.writeHead(200); res.end();
      return handle(u);
    }

    if (url.pathname === '/health') { res.writeHead(200); return res.end('ok'); }
    res.writeHead(404); res.end('Not found');
  } catch (e) {
    console.error('http error:', e.message);
    if (!res.headersSent) json(res, 500, { ok: false, error: 'Server error' });
  }
}).listen(PORT, async () => {
  console.log(`Lunc Fun game on port ${PORT} — ${PUBLIC_URL}`);
  if (MODE === 'webhook') {
    const setHook = () => tg('setWebhook', {
      url: PUBLIC_URL + HOOK_PATH,
      secret_token: HOOK_SECRET,
      allowed_updates: ['message', 'callback_query', 'inline_query'],
    }).then(() => console.log('Webhook set.'))
      .catch(e => { console.error('setWebhook:', e.message, '- retrying in 30 s'); setTimeout(setHook, 30000); });
    setHook();
  } else if (MODE === 'polling') {
    poll();
  } // MODE=none: this server only serves the game and scores (Cosmos-Bot handles /play)
  else console.log('MODE=none: not reading Telegram updates.');
});

process.on('unhandledRejection', e => console.error('unexpected error:', e && e.message));
