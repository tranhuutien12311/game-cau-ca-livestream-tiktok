// Máy chủ: web game (localhost) + trang quản lý + kết nối TikTok
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { Game } = require('./src/game');
const { TikTokBridge } = require('./src/tiktok');
const voice = require('./src/voice');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

const game = new Game();
const tiktok = new TikTokBridge(game);

// Tự dò ảnh trong public/assets: char-<số>.(png|webp) = nhân vật, map*.(webp|png|jpg) = bản đồ.
// Thêm ảnh mới vào thư mục là game tự nhận (dò lại mỗi 15 giây), không cần sửa code.
const fs = require('fs');
const ASSET_DIR = path.join(__dirname, 'public', 'assets');
function scanAssets() {
  let files = [];
  try { files = fs.readdirSync(ASSET_DIR); } catch (e) { /* chưa có thư mục */ }
  const chars = new Map();
  for (const f of files) {
    const m = f.match(/^char-(\d+)\.(png|webp)$/i);
    if (m) { const n = Number(m[1]); const ext = m[2].toLowerCase(); if (!chars.has(n) || ext === 'png') chars.set(n, f); }
  }
  const nums = [...chars.keys()].sort((a, b) => a - b);
  const next = {
    chars: nums, charFiles: nums.map((n) => chars.get(n)),
    maps: files.filter((f) => /^map[\w.-]*\.(webp|png|jpe?g)$/i.test(f)).sort(),
  };
  const changed = JSON.stringify(next) !== JSON.stringify(game.assets);
  game.assets = next;
  return changed;
}
scanAssets();
setInterval(() => { if (scanAssets()) game.changed(); }, 15000);

game.on('change', () => io.emit('state', game.snapshot()));
game.on('fx', (e) => io.emit('fx', e));
// Giọng đọc: tạo file mp3 lần lượt theo thứ tự rồi báo màn hình game phát
let sayChain = Promise.resolve();
game.on('say', (m) => {
  const t = game.settings.tts || {};
  // Giọng trình duyệt (vd HoaiMy của Edge): nơi phát tiếng có giọng đó thì để nó đọc,
  // không có thì server đọc bằng chị Google để không bị im lặng
  if (t.engine === 'browser' && audioLeaderInfo && browserVoiceOK(audioLeaderInfo.voices)) { io.emit('say', m); return; }
  const engine = t.engine === 'browser' ? 'google' : (t.engine || 'google');
  sayChain = sayChain.then(async () => {
    try {
      const r = await voice.synth(m.text, {
        engine, rate: t.rate || 1, pitch: t.pitch || 1,
        eleven: { key: t.elevenKey, voiceId: t.elevenVoice || voice.ADAM },
      });
      io.emit('say', { ...m, url: `/tts/${r.key}.mp3`, engine: r.engine });
      io.emit('ttsStatus', { ...voice.status(), used: r.engine, wanted: t.engine });
    } catch (e) {
      io.emit('say', m); // lỗi mạng: màn hình game dùng giọng trình duyệt
    }
  });
});
app.get('/tts/:key.mp3', (req, res) => {
  const buf = voice.getAudio(req.params.key);
  if (!buf) return res.status(404).end();
  const type = buf.slice(0, 4).toString() === 'RIFF' ? 'audio/wav' : 'audio/mpeg';   // giọng Windows là WAV
  res.set({ 'Content-Type': type, 'Cache-Control': 'public, max-age=3600' }).send(buf);
});
let voices = [];   // giọng tiếng Việt mà màn hình game báo về
tiktok.on('status', (s) => io.emit('tiktok', s));
setInterval(() => io.emit('tiktok', tiktok.info()), 5000);

let simSeq = 0;
function simUser(name, avatar) {
  name = String(name || '').trim() || 'Khách ' + (++simSeq);
  // giả lập chỉ cho phép ảnh nội bộ (để thử avatar)
  const av = typeof avatar === 'string' && /^\/assets\/[\w.-]+$/.test(avatar) ? avatar : '';
  return { id: 'sim_' + name.toLowerCase().replace(/\s+/g, '_'), name, avatar: av, sim: true };
}

async function handleAdmin(msg) {
  switch (msg.type) {
    case 'connect': {
      const username = msg.username || game.settings.tiktokUser;
      game.setSettings({ tiktokUser: username, ...(msg.apiKey !== undefined ? { signApiKey: msg.apiKey } : {}) });
      tiktok.connect(username, game.settings.signApiKey).catch((e) => tiktok.setStatus('error', e.message));
      return;
    }
    case 'disconnect': return tiktok.disconnect();
    case 'settings':
      if (msg.settings && msg.settings.tts && (msg.settings.tts.elevenKey || msg.settings.tts.engine === 'eleven')) voice.resetEleven();
      game.setSettings(msg.settings);
      if (msg.settings && msg.settings.tts) pickAudioLeader();   // đổi giọng thì chọn lại nơi phát tiếng
      return;
    case 'kick': return game.kick(msg.id);
    case 'setRod': return game.setRod(msg.id, Number(msg.level) || 0);
    case 'giveBait': {
      const p = game.players.get(msg.id);
      if (!p) throw new Error('Không tìm thấy người chơi');
      return game.giveBait(p, Math.max(1, Math.min(5, Number(msg.tier) || 1)), Math.max(1, Math.min(60, Number(msg.minutes) || 5)));
    }
    case 'clearBait': {
      const p = game.players.get(msg.id);
      if (!p) throw new Error('Không tìm thấy người chơi');
      p.baitTier = 0; p.baitUntil = 0; p.baitInv = {}; game.saveProfile(p); game.changed();
      return;
    }
    case 'ban': return game.ban(msg.id);
    case 'unban': return game.unban(msg.id);
    case 'catch': return game.forceCatch(msg.id, msg.rarity);
    case 'clearBots': return game.clearBots();
    case 'resetBoard': return game.resetBoard();
    case 'rain': return game.startRain();
    case 'guideTest': return game.sayGuide();
    case 'testVoice': return game.say('test', msg.text || 'Xin chào cả nhà! Đây là giọng đọc của ao câu cá. Cảm ơn mọi người đã ghé xem live!', 10);
    case 'sim': {
      const u = simUser(msg.name, msg.avatar);
      if (msg.kind === 'chat') game.onChat(u, msg.text || 'câu');
      else if (msg.kind === 'gift') game.onGift(u, { giftName: msg.giftName || 'Rose', diamonds: Number(msg.diamonds) || 1, count: Number(msg.count) || 1 });
      else if (msg.kind === 'like') game.onLike(u, Number(msg.count) || 50);
      else if (msg.kind === 'follow') game.onFollow(u);
      else if (msg.kind === 'share') game.onShare(u);
      else if (msg.kind === 'member') game.onMember(u);
      return;
    }
    default: throw new Error('Lệnh không hợp lệ: ' + msg.type);
  }
}

// Chỉ 1 nơi được phát tiếng (nhạc + giọng đọc): ưu tiên nguồn "Liên kết" trong LIVE Studio (?studio),
// sau đó tới cửa sổ game mở gần nhất. Tránh tiếng bị phát 2 lần chồng nhau.
const audioClients = new Map();   // socket.id -> { prio, t, kind, voices: [tên giọng trình duyệt] }
let audioLeaderInfo = null;
// Nơi phát tiếng có giọng trình duyệt đang chọn không (chưa chọn cụ thể thì cần có HoaiMy)
function browserVoiceOK(names) {
  const t = game.settings.tts || {};
  names = names || [];
  if (t.voice) return names.includes(t.voice);
  return names.some((n) => /Ho(a|à)i ?My/i.test(n));
}
function pickAudioLeader() {
  const t = game.settings.tts || {};
  let pool = [...audioClients.entries()].map(([id, c]) => ({ id, ...c }));
  // dùng giọng trình duyệt: ưu tiên nơi có giọng đó (vd cửa sổ Edge có HoaiMy), dù LIVE Studio có ưu tiên cao hơn
  if (t.engine === 'browser') {
    const good = pool.filter((c) => browserVoiceOK(c.voices));
    if (good.length) pool = good;
  }
  let best = null;
  for (const c of pool) if (!best || c.prio > best.prio || (c.prio === best.prio && c.t > best.t)) best = c;
  audioLeaderInfo = best;
  // danh sách giọng tiếng Việt gộp từ mọi cửa sổ (cho trang quản lý chọn)
  const all = new Map();
  for (const c of audioClients.values()) for (const n of c.voices || []) all.set(n, { name: n, lang: 'vi-VN' });
  voices = [...all.values()];
  io.emit('voices', voices);
  io.emit('audioLeader', best ? { id: best.id, kind: best.kind + (t.engine === 'browser' && browserVoiceOK(best.voices) ? ' – có giọng ' + (t.voice || 'Hoài My') : '') } : null);
}

io.on('connection', (socket) => {
  socket.on('audioClient', (info) => {
    const studio = info && info.studio;
    const old = audioClients.get(socket.id);
    const names = Array.isArray(info && info.voices) ? info.voices.slice(0, 30).map((n) => String(n).slice(0, 120)) : (old ? old.voices : []);
    audioClients.set(socket.id, { prio: studio ? 2 : 1, t: old ? old.t : Date.now(), kind: studio ? 'LIVE Studio (Liên kết)' : 'Cửa sổ game', voices: names });
    pickAudioLeader();
  });
  // nơi phát tiếng báo đã đọc xong câu nào, bằng giọng gì (cho trang quản lý xem)
  socket.on('ttsPlayed', (r) => { if (r && typeof r === 'object') io.emit('ttsPlayed', { ok: !!r.ok, voice: String(r.voice || '').slice(0, 120), ms: Number(r.ms) || 0, text: String(r.text || '').slice(0, 80) }); });
  socket.on('disconnect', () => { if (audioClients.delete(socket.id)) pickAudioLeader(); });
  pickAudioLeader();   // cho trang vừa mở biết tiếng đang phát ở đâu
  socket.emit('state', game.snapshot());
  socket.emit('tiktok', tiktok.info());
  socket.emit('voices', voices);
  socket.on('voices', (list) => {
    if (!Array.isArray(list)) return;
    const names = list.slice(0, 30).map((v) => String(v && v.name).slice(0, 120));
    const c = audioClients.get(socket.id);
    if (c) { c.voices = names; pickAudioLeader(); }
  });
  socket.on('admin', async (msg, ack) => {
    try {
      const r = await handleAdmin(msg || {});
      if (typeof ack === 'function') ack({ ok: true, r });
    } catch (e) {
      if (typeof ack === 'function') ack({ ok: false, error: e.message });
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log('==============================================');
  console.log(` Màn hình game : http://localhost:${PORT}`);
  console.log(` Trang quản lý : http://localhost:${PORT}/admin`);
  console.log('==============================================');
  if (game.settings.tiktokUser && process.env.AUTO_CONNECT !== '0') {
    tiktok.connect(game.settings.tiktokUser, game.settings.signApiKey).catch(() => {});
  }
});
