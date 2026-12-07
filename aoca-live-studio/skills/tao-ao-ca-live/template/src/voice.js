// Tạo file giọng đọc (mp3) trên server để màn hình game phát ra.
// - Microsoft Edge (HoaiMy nữ / NamMinh nam): giọng neural tự nhiên, cần Internet
// - Google (chị Google): dự phòng khi Microsoft lỗi
// Cả hai đều là dịch vụ đọc miễn phí không chính thức, có thể thay đổi; lỗi thì màn hình game dùng giọng trình duyệt.
const crypto = require('crypto');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

// Giọng Adam mặc định của ElevenLabs (nam). Mô hình Flash v2.5 đọc được tiếng Việt, nhanh, ít tốn credit.
const ADAM = 'pNInz6obpgDQGcFmaJgB';
const ELEVEN_MODEL = 'eleven_flash_v2_5';
let elevenDownUntil = 0;
let lastError = '';

const ENGINES = {
  'win-an':       { label: '👨 Nam – An (giọng Windows, chạy trên máy, không cần mạng)', win: true },
  'eleven':       { label: '🎙️ Adam (ElevenLabs, cần API key, tốn credit)', eleven: true },
  'edge-hoaimy':  { label: '👩 Nữ – HoaiMy (Microsoft, tự nhiên nhất)', edge: 'vi-VN-HoaiMyNeural' },
  'google':       { label: '👩 Nữ – chị Google', google: true },
  'edge-namminh': { label: '👨 Nam – NamMinh (Microsoft)', edge: 'vi-VN-NamMinhNeural' },
  'browser':      { label: '🖥 Giọng có sẵn của trình duyệt', browser: true },
};

const cache = new Map();          // key -> Buffer mp3
const MAX_CACHE = 300;
// Microsoft hay chặn: lỗi 1 lần thì tạm bỏ qua giọng Microsoft 3 phút để không làm chậm giọng đọc
let edgeDownUntil = 0;

const escapeXml = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
const pct = (v) => { const n = Math.round(v); return (n >= 0 ? '+' : '') + n + '%'; };

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('Hết thời gian chờ')), ms))]);
}

// Microsoft chặn nếu mỗi câu mở kết nối mới, nên giữ 1 kết nối cho mỗi giọng và dùng lại.
// Kết nối bị đứt thì mở lại và thử thêm 1 lần.
const edgeConns = new Map();   // tên giọng -> MsEdgeTTS
async function getEdge(voice) {
  let t = edgeConns.get(voice);
  if (!t) {
    t = new MsEdgeTTS();
    await t.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    edgeConns.set(voice, t);
  }
  return t;
}
async function edgeTTS(text, voice, rate, pitch) {
  const hz = Math.round((pitch - 1) * 60);
  const opts = { rate: pct((rate - 1) * 100), pitch: (hz >= 0 ? '+' : '') + hz + 'Hz' };
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    const tts = await getEdge(voice);
    try {
      const { audioStream } = tts.toStream(escapeXml(text), opts);
      const chunks = [];
      for await (const c of audioStream) chunks.push(c);
      const buf = Buffer.concat(chunks);
      if (buf.length < 500) throw new Error('Microsoft trả về âm thanh rỗng');
      return buf;
    } catch (e) {
      lastErr = e;
      try { tts.close(); } catch {}
      edgeConns.delete(voice);
    }
  }
  throw lastErr;
}

async function elevenTTS(text, o = {}) {
  if (!o.key) throw new Error('Chưa nhập API key ElevenLabs');
  const voice = encodeURIComponent(o.voiceId || ADAM);
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': o.key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: o.model || ELEVEN_MODEL,
      language_code: 'vi',
      voice_settings: { stability: 0.45, similarity_boost: 0.8, speed: Math.max(0.7, Math.min(1.2, o.rate || 1)) },
    }),
  });
  if (!r.ok) {
    let detail = '';
    try { const j = await r.json(); detail = (j.detail && (j.detail.message || j.detail.status || JSON.stringify(j.detail))) || ''; } catch {}
    const why = r.status === 401 ? 'API key sai hoặc đã hết hạn'
      : r.status === 402 || /quota|credit/i.test(detail) ? 'Tài khoản ElevenLabs đã hết credit'
      : r.status === 429 ? 'Gửi quá nhiều, ElevenLabs tạm giới hạn' : `lỗi ${r.status}`;
    throw new Error(`ElevenLabs: ${why}${detail ? ' (' + String(detail).slice(0, 120) + ')' : ''}`);
  }
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 500) throw new Error('ElevenLabs trả về âm thanh rỗng');
  return buf;
}

// ---------- Giọng có sẵn của Windows (Microsoft An, nam) ----------
// Giữ 1 tiến trình PowerShell chạy nền (src/winvoice.ps1), gửi từng câu qua stdin, nhận file WAV.
const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const WIN_DIR = path.join(os.tmpdir(), 'aoca-tts');
let win = null;   // { proc, pending: Map(id -> {resolve, reject}), buf, ready }
let winSeq = 0;
function startWin() {
  if (process.platform !== 'win32') throw new Error('Giọng Windows chỉ có trên máy Windows');
  fs.mkdirSync(WIN_DIR, { recursive: true });
  const proc = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'winvoice.ps1')], { windowsHide: true });
  const w = { proc, pending: new Map(), buf: '', ready: null };
  w.ready = new Promise((res, rej) => { w.readyRes = res; w.readyRej = rej; });
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (d) => {
    w.buf += d;
    let i;
    while ((i = w.buf.indexOf('\n')) >= 0) {
      const line = w.buf.slice(0, i).trim(); w.buf = w.buf.slice(i + 1);
      if (!line) continue;
      let msg; try { msg = JSON.parse(line); } catch { continue; }
      if (msg.ready) { w.voices = msg.voices; w.readyRes(); continue; }
      const p = w.pending.get(String(msg.id));
      if (p) { w.pending.delete(String(msg.id)); msg.ok ? p.resolve() : p.reject(new Error(msg.error || 'Giọng Windows lỗi')); }
    }
  });
  proc.on('exit', () => {
    for (const p of w.pending.values()) p.reject(new Error('Tiến trình giọng Windows đã dừng'));
    w.readyRej(new Error('Không mở được giọng Windows'));
    if (win === w) win = null;
  });
  proc.on('error', (e) => { w.readyRej(e); if (win === w) win = null; });
  win = w;
  return w;
}
async function winTTS(text, rate, pitch) {
  const w = win || startWin();
  await w.ready;
  const id = String(++winSeq);
  const out = path.join(WIN_DIR, `t${id}.wav`);
  const done = new Promise((resolve, reject) => w.pending.set(id, { resolve, reject }));
  w.proc.stdin.write(JSON.stringify({ id, text, voice: 'Microsoft An', rate: Math.max(0.5, Math.min(2, rate)), pitch: Math.max(0, Math.min(2, pitch)), out }) + '\n', 'utf8');
  await done;
  const buf = fs.readFileSync(out);
  fs.unlink(out, () => {});
  return buf;
}

async function googleTTS(text) {
  const url = 'https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=' + encodeURIComponent(String(text).slice(0, 200));
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error('Google TTS lỗi ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 500) throw new Error('Google trả về âm thanh rỗng');
  return buf;
}

// Trả về { key, engine } của file đã tạo; ném lỗi nếu mọi cách đều thất bại
async function synth(text, { engine = 'google', rate = 1, pitch = 1, eleven = {} } = {}) {
  const order = engine === 'google' ? ['google', 'edge-hoaimy']
    : engine === 'eleven' ? ['eleven', 'google']
    : engine === 'win-an' ? ['win-an', 'google']
    : engine === 'edge-namminh' ? ['edge-namminh', 'google']
    : ['edge-hoaimy', 'google'];
  let lastErr;
  for (const eng of order) {
    const key = crypto.createHash('sha1').update([eng, eleven.voiceId || '', rate, pitch, text].join('|')).digest('hex').slice(0, 20);
    if (cache.has(key)) return { key, engine: eng };
    const e = ENGINES[eng];
    if (e.edge && Date.now() < edgeDownUntil) continue;
    if (e.eleven && Date.now() < elevenDownUntil) continue;
    try {
      const buf = e.win ? await withTimeout(winTTS(text, rate, pitch), 10000)
        : e.eleven ? await withTimeout(elevenTTS(text, { ...eleven, rate }), 12000)
        : e.edge ? await withTimeout(edgeTTS(text, e.edge, rate, pitch), 15000)
        : await withTimeout(googleTTS(text), 8000);
      cache.set(key, buf);
      if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
      if (e.eleven) lastError = '';
      return { key, engine: eng };
    } catch (err) {
      lastErr = err;
      if (e.edge) edgeDownUntil = Date.now() + 60 * 1000;
      // ElevenLabs lỗi (sai key, hết credit…): tạm dùng chị Google 2 phút, không gọi lại liên tục
      if (e.eleven) { elevenDownUntil = Date.now() + 2 * 60 * 1000; lastError = err.message; }
      console.warn(`[Giọng đọc] ${eng} lỗi: ${err.message}${e.edge || e.eleven ? ' (tạm dùng chị Google)' : ''}`);
    }
  }
  throw lastErr || new Error('Không tạo được giọng đọc');
}

function getAudio(key) { return cache.get(key); }

// Thử lại ElevenLabs ngay (sau khi đổi API key)
function resetEleven() { elevenDownUntil = 0; lastError = ''; }
function status() { return { elevenError: lastError, elevenPaused: Date.now() < elevenDownUntil }; }

module.exports = { ENGINES, ADAM, synth, getAudio, resetEleven, status };
