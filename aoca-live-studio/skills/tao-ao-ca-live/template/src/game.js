// Logic game: người chơi, bot, câu cá, bảng xếp hạng
const EventEmitter = require('events');
const { rollFish, luckFromDiamonds, RARITY, RODS, BAITS, BAIT_FOLLOW, FISH_POWER, rodLevelFor, snapChance, baitForGift, GIFT_DEFAULTS, applyGiftTiers, migrateGiftNames, giftLabelFor } = require('./fish');
const store = require('./store');

const DEFAULT_SETTINGS = {
  giftTiers: JSON.parse(JSON.stringify(GIFT_DEFAULTS)),   // quà TikTok (xu) -> mồi / cần
  title: 'AO CÁ VUI VẺ',
  maxSlots: 12,          // số chỗ câu trên màn hình
  botCount: 8,           // số bot muốn thả
  idleMinutes: 5,        // người thật im lặng quá X phút thì rời ao
  likeGoal: 500,         // đủ số tim thì Mưa cá
  rainSeconds: 30,
  music: { enabled: true, volume: 0.35, ambience: true },   // nhạc nền (phát ở cửa sổ game)
  // Đọc hướng dẫn cách chơi khi có người vào phòng live. {name} = tên người vào, {kw} = lệnh vào câu
  guide: {
    enabled: true,
    cooldown: 30,        // mỗi lần đọc cách nhau ít nhất bao nhiêu giây
    every: 5,            // không ai vào thì cứ bao nhiêu phút nhắc 1 lần (0 = tắt)
    lines: [
      'Chào mừng {name} đến ao câu! Gõ {kw} để vào câu cá, thả tim để câu liên tục nhé!',
      'Xin chào {name}! Muốn chơi thì gõ {kw}, thả tim để câu nhanh hơn, tặng quà để nhận mồi xịn và lên cần!',
      'Chào {name}! Gõ {kw} để vào ao. Khi có cá khủng thì gõ kéo để phụ một tay nha!',
      '{name} ơi, gõ {kw} để câu cá, gõ kho mồi để xem mồi, thả tim đủ thì có mưa cá đó!',
    ],
  },
  tugEnabled: true,      // cá khủng: mọi người gõ "kéo"/"hụt"
  // camera: zoom vào người mới vào chơi + tự đi tuần zoom các người chơi (ưu tiên người thật)
  // hiệu ứng cho đỡ nhàm: bão khi kéo cá khủng, ngày/đêm, pháo hoa, cá nhảy
  // quà = thắng chắc: tổng xu của 1 lần tặng (cả combo) đạt mốc thì chắc chắn ra cá hiếm, nhân điểm
  win: { enabled: true, rare: 5, epic: 20, legend: 99, rareMult: 2, epicMult: 2, legendMult: 3,
    jackpot: true, jackpotGoal: 300, goldSec: 60, jackpotBonus: 1000 },
  fx: { storm: true, dayNight: true, cycleMin: 10, fireworks: true, jumps: true, aura: true },
  cam: { join: true, joinZoom: 1.8, joinSec: 4, tour: true, tourEvery: 20, tourSec: 5, tourZoom: 1.5, realPct: 85, panSec: 15 },
  tug: {
    cooldown: 120,       // nghỉ bao nhiêu giây giữa 2 lần cá khủng
    bots: false,         // bot có được tự dính cá khủng không
    pullStep: 7,         // mỗi lần gõ "kéo" cộng bao nhiêu %
    missStep: 7,         // mỗi lần gõ "hụt" trừ bao nhiêu %
    epicSec: 12, legendSec: 16,      // thời gian kéo co
    epicPull: 2.5, legendPull: 3.5,  // cá giằng: mỗi giây trừ bao nhiêu %
    helperBonus: 10,     // người phụ kéo được bao nhiêu % điểm con cá
    zoom: 1.6,           // camera phóng to vào người kéo cá khủng (1 = tắt)
  },
  likeSeconds: 0.6,      // mỗi tim cộng bao nhiêu giây "câu liên tục"
  likeMaxSeconds: 30,    // dồn tối đa bao nhiêu giây
  showBotsOnBoard: true, // bot có hiện trên bảng xếp hạng không
  charScale: 100,        // cỡ nhân vật (%)
  mapWide: true,         // bản đồ rộng gấp đôi: ghép thêm nửa lật gương bên phải, camera lia qua lại
  map: 'map.webp',       // ảnh bản đồ trong public/assets (map*.webp/png/jpg)
  spotsByMap: {},        // chỗ đứng đã lưu riêng cho từng bản đồ
  skinCmd: true,         // cho người xem gõ "nhân vật 3" để đổi nhân vật
  botChat: true,         // bot thỉnh thoảng nói chuyện
  joinKeyword: '',       // để trống = bình luận gì cũng vào câu
  tiktokUser: '',
  signApiKey: '',
  // Giọng đọc (đọc trên màn hình game bằng giọng của trình duyệt)
  tts: { enabled: true, engine: 'google', elevenKey: '', elevenVoice: 'pNInz6obpgDQGcFmaJgB', voice: '', rate: 1.05, pitch: 1, volume: 1, rod: true, snap: true, tug: true, guide: true, gift: true, follow: true, share: true, join: true, rare: true, rain: true, chat: false },
  // Điểm đứng câu trên bản đồ (tọa độ khung 1080x1920, là vị trí chân nhân vật)
  spots: [
    { x: 395, y: 245 }, { x: 290, y: 350 }, { x: 315, y: 515 }, { x: 415, y: 700 }, { x: 300, y: 900 },
    { x: 805, y: 970 }, { x: 765, y: 1100 }, { x: 760, y: 1258 }, { x: 855, y: 1405 },
    { x: 750, y: 300 }, { x: 760, y: 520 }, { x: 920, y: 860 }, { x: 140, y: 1120 }, { x: 180, y: 1330 },
    { x: 960, y: 1555 }, { x: 250, y: 790 },
  ],
};
const DEFAULT_SPOTS = DEFAULT_SETTINGS.spots.map((s) => ({ ...s }));

const BOT_FIRST = ['Tuấn', 'Hùng', 'Long', 'Nam', 'Minh', 'Phong', 'Khoa', 'Huy', 'Đạt', 'Tâm', 'Lan', 'Mai',
  'Hoa', 'Thảo', 'Vy', 'Ngọc', 'Trang', 'Linh', 'Quân', 'Bảo', 'Tú', 'Khánh', 'Sơn', 'Dũng', 'Hải', 'Phúc',
  'Thắng', 'Hiếu', 'Nhi', 'Yến', 'Tài', 'Lộc', 'Duy', 'Vũ', 'Thư', 'Hân'];
const BOT_STYLE = [
  (n) => n, (n) => 'Bé ' + n, (n) => 'Anh ' + n, (n) => 'Chú ' + n, (n) => n + ' Cần Thủ',
  (n) => n + '_99', (n) => n + '.cauca', (n) => n + ' 2k', (n) => n + ' Miền Tây', (n) => n + '_88', (n) => n + ' Bắc Ninh',
];
const BOT_CHATS = ['câu đi ae', 'cá to quá', 'hôm nay cá cắn mạnh ghê', 'xin vía cá rồng', 'ae câu được gì rồi',
  'mồi ngon quá', 'chờ mãi chưa cắn', 'lên lên lên', 'đỉnh quá', 'thả tim cho mưa cá đi ae', 'haha dính rồi',
  'cá này nặng thật', 'xin chỗ đẹp', 'ao này nhiều cá ghê', 'câu tới sáng luôn'];

const rand = (a, b) => a + Math.random() * (b - a);
const TTS_KEYS = ['gift', 'follow', 'share', 'join', 'rare', 'rain', 'chat', 'rod', 'snap', 'tug', 'guide'];
// Chuẩn hóa câu lệnh: bỏ dấu tiếng Việt, chữ thường, gộp khoảng trắng
function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
    .toLowerCase().replace(/[!.,]+$/g, '').replace(/\s+/g, ' ').trim();
}
const fmtMs = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 3600 ? `${Math.floor(s / 3600)}h${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const pct = (x) => Math.round(x * 100) + '%';
const clipName = (n) => { n = String(n || ''); return n.length > 16 ? n.slice(0, 15) + '…' : n; };
// "tôm", "moi tom", "3" -> loại mồi
function parseBait(s) {
  const n = norm(s).replace(/^moi\s*/, '');
  if (/^\d+$/.test(n)) { const t = Number(n); return t >= 1 && t < BAITS.length ? t : 0; }
  // khớp tên ngắn, hoặc 1 chữ trong tên (vd "tôm" -> Huyết Tôm, "long" / "thần long" -> Thần Long Châu)
  let i = BAITS.findIndex((b, idx) => idx > 0 && (norm(b.short) === n || norm(b.name) === n));
  if (i < 0 && n.length >= 2) i = BAITS.findIndex((b, idx) => idx > 0 && (` ${norm(b.name)} `).includes(` ${n} `));
  return i > 0 ? i : 0;
}
// Tên đọc được: bỏ emoji/ký tự lạ, đổi _ . - thành khoảng trắng
function speakName(n) {
  const s = String(n || '').replace(/[_.\-]+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
  return s.slice(0, 30) || 'bạn';
}
// Thời gian kéo cá (ms) theo độ hiếm
const FIGHT_MS = { junk: 1600, common: 2000, uncommon: 2500, rare: 3200, epic: 4200, legendary: 5500 };
// Cá khủng: thời gian kéo co và sức giằng (mỗi giây trừ bao nhiêu % lực kéo)
const TUG_RARITY = { epic: 1, legendary: 1 };   // loại cá được tính là cá khủng
const WIN_LIMITS = {
  rare: [1, 100000], epic: [1, 100000], legend: [1, 100000], rareMult: [1, 20], epicMult: [1, 20], legendMult: [1, 50],
  jackpotGoal: [10, 1000000], goldSec: [10, 600], jackpotBonus: [0, 1000000],
};
const WIN_LABEL = { rare: 'THẮNG!', epic: 'THẮNG LỚN!', legendary: 'SIÊU THẮNG!' };
const CAM_LIMITS = {
  joinZoom: [1, 2.5], joinSec: [1, 15], tourEvery: [5, 600], tourSec: [2, 30], tourZoom: [1, 2.5], realPct: [0, 100], panSec: [5, 120],
};
const TUG_LIMITS = {
  cooldown: [0, 3600], pullStep: [1, 50], missStep: [0, 50], epicSec: [5, 60], legendSec: [5, 60],
  epicPull: [0, 20], legendPull: [0, 20], helperBonus: [0, 100], zoom: [1, 2.5],
};
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

class Game extends EventEmitter {
  constructor() {
    super();
    this.settings = store.load('settings', DEFAULT_SETTINGS);
    if (!Array.isArray(this.settings.spots) || this.settings.spots.length < 2) this.settings.spots = DEFAULT_SPOTS.map((p) => ({ ...p }));
    this.fitSpotsToWidth();
    this.settings.maxSlots = Math.min(this.settings.maxSlots, this.settings.spots.length);
    this.settings.tts = { ...DEFAULT_SETTINGS.tts, ...(this.settings.tts || {}) };
    this.settings.tug = { ...DEFAULT_SETTINGS.tug, ...(this.settings.tug || {}) };
    this.settings.cam = { ...DEFAULT_SETTINGS.cam, ...(this.settings.cam || {}) };
    this.settings.fx = { ...DEFAULT_SETTINGS.fx, ...(this.settings.fx || {}) };
    this.settings.win = { ...DEFAULT_SETTINGS.win, ...(this.settings.win || {}) };
    this.jackpot = 0;          // hũ vàng: xu cả phòng góp
    this.goldUntil = 0;        // giờ vàng: x2 điểm cả ao
    this.settings.music = { ...DEFAULT_SETTINGS.music, ...(this.settings.music || {}) };
    this.settings.guide = { ...DEFAULT_SETTINGS.guide, ...(this.settings.guide || {}) };
    if (!this.settings.giftTiers) this.settings.giftTiers = JSON.parse(JSON.stringify(GIFT_DEFAULTS));
    if (migrateGiftNames(this.settings.giftTiers)) store.save('settings', this.settings);   // tên quà cũ -> tên đúng bảng quà TikTok VN
    applyGiftTiers(this.settings.giftTiers);
    this.memberQueue = [];
    this.lastGuide = 0;            // người vào phòng thì chào được ngay
    this.startedAt = Date.now();   // nhắc định kỳ thì tính từ lúc mở server
    setInterval(() => this.guideTick(), 2000);
    this.lastTugEnd = 0;
    this.lastJoinSay = 0;
    this.board = store.load('leaderboard', {});          // chỉ người thật, lưu lâu dài
    this.banned = new Set(store.load('banned', { list: [] }).list);
    this.players = new Map();
    this.queue = [];
    this.likeEnergy = 0;
    this.rainUntil = 0;
    this.botSeq = 0;
    this.nextBotAt = 0;
    this._changeTimer = null;
    setInterval(() => this.tick(), 200);
    setInterval(() => this.balance(), 1200);
    setInterval(() => this.botTalk(), 4000);
  }

  // ---------- tiện ích ----------
  changed() {
    if (this._changeTimer) return;
    this._changeTimer = setTimeout(() => {
      this._changeTimer = null;
      this.emit('change');
    }, 120);
  }
  fx(e) { this.emit('fx', { ...e, at: Date.now() }); }
  // Gửi câu cần đọc tới màn hình game. prio cao hơn thì không bị bỏ khi hàng chờ đầy.
  say(kind, text, prio = 5) {
    const t = this.settings.tts;
    if (!t || !t.enabled || (kind !== 'test' && !t[kind])) return;
    this.emit('say', { kind, text, prio });
  }
  realPlayers() { return [...this.players.values()].filter((p) => !p.isBot); }
  bots() { return [...this.players.values()].filter((p) => p.isBot); }

  freeSlot() {
    const used = new Set([...this.players.values()].map((p) => p.slot));
    const free = [];
    for (let i = 0; i < this.settings.maxSlots; i++) if (!used.has(i)) free.push(i);
    return free.length ? pick(free) : -1;
  }

  makePlayer({ id, name, avatar, isBot, sim, slot }) {
    const now = Date.now();
    const saved = !isBot && this.board[id];
    return {
      id, name, avatar: avatar || '', isBot: !!isBot, sim: !!sim, slot,
      score: saved ? saved.score : 0,
      catches: saved ? saved.catches : 0,
      best: saved ? saved.best : null,
      diamonds: saved ? saved.diamonds || 0 : 0,
      rod: saved ? saved.rod || 0 : (isBot ? pick([0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4]) : 0),
      skin: saved && saved.skin ? saved.skin : 0,     // số nhân vật tự chọn (0 = tự chia theo tên)
      state: 'arrive',
      stateUntil: now + rand(1200, 2500),
      lastActive: now,
      joinedAt: now,
      baitTier: saved && saved.baitUntil > now ? saved.baitTier : 0,
      baitUntil: saved && saved.baitUntil > now ? saved.baitUntil : 0,
      baitInv: saved && saved.baitInv ? { ...saved.baitInv } : {},
      pending: [],
      forceRarity: null,
      leaveAt: isBot ? now + rand(3, 9) * 60000 : 0,
      nextChatAt: now + rand(15000, 60000),
    };
  }

  remove(id, reason) {
    const p = this.players.get(id);
    if (!p) return;
    if (!p.isBot) { this.stashActive(p); this.saveProfile(p); }   // rời ao: cất mồi vào kho, không bị trừ thời gian
    this.players.delete(id);
    for (const h of this.players.values()) if (h.helping === id) { h.helping = null; h.stateUntil = Date.now() + 1000; }
    this.fx({ type: 'leave', id, name: p.name, isBot: p.isBot, reason });
    this.changed();
  }

  // ---------- người thật ----------
  // Đưa người xem vào ao (hoặc cập nhật nếu đã có). force = quà: luôn tìm chỗ.
  touch(user, force = false) {
    if (!user || !user.id || this.banned.has(user.id)) return null;
    const now = Date.now();
    let p = this.players.get(user.id);
    if (p) {
      p.lastActive = now;
      if (user.name) p.name = user.name;
      if (user.avatar) p.avatar = user.avatar;
      return p;
    }
    let slot = this.freeSlot();
    let replaced = null;
    if (slot < 0) {
      // Hết chỗ: người thật thế chỗ một bot
      const bots = this.bots();
      if (bots.length) {
        const calm = bots.filter((b) => b.state !== 'reeling');
        const bot = pick(calm.length ? calm : bots);
        slot = bot.slot;
        replaced = bot.name;
        this.remove(bot.id, 'replaced');
      } else {
        // Toàn người thật: mời người im lặng lâu nhất ra
        const idle = this.realPlayers().sort((a, b) => a.lastActive - b.lastActive)[0];
        if (idle && (force || now - idle.lastActive > 60000)) {
          slot = idle.slot;
          this.remove(idle.id, 'rotated');
        } else {
          this.enqueue(user);
          return null;
        }
      }
    }
    this.queue = this.queue.filter((u) => u.id !== user.id);
    p = this.makePlayer({ ...user, isBot: false, slot });
    this.players.set(p.id, p);
    if (!this.baitOf(p)) this.autoEquip(p);   // quay lại ao: lấy mồi tốt nhất trong kho
    this.fx({ type: 'join', id: p.id, name: p.name, replaced, isBot: false });
    if (now - this.lastJoinSay > 7000) {
      this.lastJoinSay = now;
      this.say('join', pick([
        `Chào mừng ${speakName(p.name)} vào ao câu!`,
        `${speakName(p.name)} đã vào câu cá, chúc may mắn nhé!`,
        `Xin chào ${speakName(p.name)}, chọn chỗ đẹp rồi đấy!`,
      ]), 2);
    }
    this.changed();
    return p;
  }

  enqueue(user) {
    if (this.queue.some((u) => u.id === user.id)) return;
    this.queue.push(user);
    if (this.queue.length > 100) this.queue.shift();
    this.changed();
  }

  onChat(user, text = '') {
    const kw = (this.settings.joinKeyword || '').trim().toLowerCase();
    const t = String(text).trim();
    // Đang có cá khủng: gõ "kéo" để phụ, "hụt" để phá (ai cũng gõ được)
    const isPull = /^k[eéèẻẽẹ]o(\s|!|$)/i.test(t);
    const isMiss = /^h[uụúùủũ]t(\s|!|$)/i.test(t);
    if ((isPull || isMiss) && this.activeTugs().length && !this.banned.has(user.id)) {
      const p0 = this.touch(user);
      this.tugAction(p0 || user, isPull);
      if (p0) this.fx({ type: 'chat', id: p0.id, name: p0.name, text: isPull ? 'KÉO! 💪' : 'HỤT! 😈' });
      return;
    }
    if (!this.banned.has(user.id) && this.handleCommand(user, t)) return;
    if (kw && !this.players.has(user.id) && !t.toLowerCase().includes(kw)) return;
    const p = this.touch(user);
    if (!p) return;
    this.fx({ type: 'chat', id: p.id, name: p.name, text: t.slice(0, 60) });
    if (t) this.say('chat', `${speakName(p.name)} nói: ${t.slice(0, 80)}`, 1);
    // Gõ "câu" khi đang chờ cá thì cá cắn sớm hơn
    if (/^(câu|cau|quăng|quang)\b/i.test(t) && p.state === 'waiting') {
      p.stateUntil = Math.min(p.stateUntil, Date.now() + rand(1200, 3500));
    }
  }

  onGift(user, { giftName = 'Quà', diamonds = 1, count = 1 } = {}) {
    const p = this.touch(user, true);
    if (!p) return;
    const n = Math.max(1, Math.min(10, count));
    const luck = luckFromDiamonds(diamonds) + Math.min(2, Math.log10(count + 1));
    for (let i = 0; i < n; i++) p.pending.push(luck);
    if (p.state === 'waiting') p.stateUntil = Math.min(p.stateUntil, Date.now() + 800);
    // Mồi theo giá trị mỗi món quà, thời gian = số phút mỗi quà x số lượng
    const tier = baitForGift(diamonds);
    const mins = BAITS[tier].minutes * Math.max(1, count);
    this.giveBait(p, tier, mins);
    this.fx({ type: 'notice', kind: 'gift', id: p.id, name: p.name,
      text: `${p.name} tặng ${giftName} x${count} → ${BAITS[tier].name} ${mins} phút!` });
    // Tích xu (giá quà) để lên cần
    p.diamonds = (p.diamonds || 0) + Math.max(1, diamonds) * Math.max(1, count);
    const newRod = Math.max(p.rod || 0, rodLevelFor(p.diamonds));
    const what = count > 1 ? `${count} ${giftName}` : giftName;
    const nm = speakName(p.name);
    this.say('gift', pick([
      `Cảm ơn ${nm} đã tặng ${what}! Nhận ${BAITS[tier].name} ${mins} phút!`,
      `Wow, ${nm} tặng ${what}! ${BAITS[tier].name} ${mins} phút đã sẵn sàng!`,
      `Cảm ơn ${nm} nhiều nhé! Tặng bạn ${BAITS[tier].name} ${mins} phút!`,
    ]), 9);
    if (newRod > (p.rod || 0)) this.rodUp(p, newRod);
    this.giftWin(p, Math.max(1, diamonds) * Math.max(1, count), giftName, count);
    this.addJackpot(p, Math.max(1, diamonds) * Math.max(1, count));
    this.saveProfile(p);
    this.changed();
  }

  // Quà đạt mốc: lần câu tới chắc chắn ra cá hiếm trở lên, không đứt dây, nhân điểm, hiện màn THẮNG
  giftWin(p, coins, giftName, count, jackpot = false) {
    const w = this.settings.win;
    if (!w.enabled && !jackpot) return;
    const rarity = jackpot || coins >= w.legend ? 'legendary' : coins >= w.epic ? 'epic' : coins >= w.rare ? 'rare' : null;
    if (!rarity) return;
    const order = { rare: 1, epic: 2, legendary: 3 };
    if (p.giftWin && order[p.giftWin.rarity] >= order[rarity] && !jackpot) return;   // đang chờ phần thắng to hơn rồi
    const mult = rarity === 'legendary' ? w.legendMult : rarity === 'epic' ? w.epicMult : w.rareMult;
    p.giftWin = { rarity, mult, coins, giftName, count, jackpot, bonus: jackpot ? w.jackpotBonus : 0 };
    if (p.state === 'reeling' && !p.tug) {
      p.hooked = rollFish(1, rarity); p.hookForced = true; p.willSnap = false;   // đang kéo: đổi luôn thành cá xịn
    } else if (p.state !== 'reeling') {
      p.forceRarity = rarity;
      if (p.state === 'waiting') p.stateUntil = Math.min(p.stateUntil, Date.now() + 900);
      else p.stateUntil = Math.min(p.stateUntil, Date.now() + 300);
    } else p.forceRarity = rarity;   // đang kéo cá khủng: lượt sau
  }

  // Hũ vàng: mọi quà góp xu, đầy hũ thì người góp cuối NỔ HŨ + cả ao Giờ vàng x2 điểm
  addJackpot(p, coins) {
    const w = this.settings.win;
    if (!w.jackpot) return;
    this.jackpot += coins;
    if (this.jackpot < w.jackpotGoal) return;
    this.jackpot = 0;
    this.goldUntil = Date.now() + w.goldSec * 1000;
    this.giftWin(p, coins, 'Hũ vàng', 1, true);
    this.fx({ type: 'jackpot', id: p.id, name: p.name, avatar: p.avatar, goldUntil: this.goldUntil, bonus: w.jackpotBonus });
    this.fx({ type: 'notice', kind: 'gift', id: p.id, name: p.name, text: `💰 ${p.name} làm NỔ HŨ VÀNG! Giờ vàng x2 điểm ${w.goldSec}s!` });
    this.say('gift', `Nổ hũ rồi! ${speakName(p.name)} làm nổ hũ vàng! Cả ao được giờ vàng, nhân đôi điểm!`, 10);
    if (Date.now() >= this.rainUntil) this.startRain();
  }

  onLike(user, count = 1) {
    const p = user ? this.touch(user) : null;
    if (p) {
      // Thả tim = câu liên tục: mỗi tim cộng thêm vài phần giây, tối đa likeMaxSeconds
      const now = Date.now();
      const s = this.settings;
      p.fastUntil = Math.min(Math.max(now, p.fastUntil || 0) + Math.max(1, count) * s.likeSeconds * 1000, now + s.likeMaxSeconds * 1000);
      if (p.state === 'waiting' && p.stateUntil - now > 2500 && !p.pending.length) p.stateUntil = now + rand(900, 1800);
      if (p.state === 'cooldown' && p.stateUntil - now > 900) p.stateUntil = now + rand(400, 800);
      this.fx({ type: 'likes', id: p.id, count: Math.min(30, Math.max(1, count)) });
    }
    if (Date.now() < this.rainUntil) { this.changed(); return; }
    this.likeEnergy += Math.max(1, count);
    if (this.likeEnergy >= this.settings.likeGoal) {
      this.likeEnergy = 0;
      this.startRain();
    }
    this.changed();
  }

  startRain() {
    this.rainUntil = Date.now() + this.settings.rainSeconds * 1000;
    this.fx({ type: 'rain', until: this.rainUntil });
    this.say('rain', 'Mưa cá bắt đầu rồi! Cả ao câu nhanh gấp đôi!', 8);
    this.changed();
  }

  onFollow(user) { this.bonusBait(user, 'follow', 'đã follow'); }
  onShare(user) { this.bonusBait(user, 'share', 'đã chia sẻ live'); }
  bonusBait(user, kind, verb) {
    const p = this.touch(user);
    if (!p) return;
    const b = BAITS[BAIT_FOLLOW];
    this.giveBait(p, BAIT_FOLLOW, b.minutes);
    this.fx({ type: 'notice', kind, id: p.id, name: p.name, text: `${p.name} ${verb} → ${b.name} ${b.minutes} phút!` });
    this.say(kind, kind === 'follow'
      ? `Cảm ơn ${speakName(p.name)} đã theo dõi kênh! Tặng bạn ${b.name} ${b.minutes} phút!`
      : `Cảm ơn ${speakName(p.name)} đã chia sẻ live! Tặng bạn ${b.name} ${b.minutes} phút!`, 7);
    this.changed();
  }

  // Mồi đang dùng (0 = không có mồi xịn)
  baitOf(p) { return p.baitUntil > Date.now() ? p.baitTier || 0 : 0; }

  // ---------- hướng dẫn cách chơi ----------
  // Người xem vào phòng live: gom tên lại, đủ thời gian giãn cách thì đọc 1 câu hướng dẫn
  onMember(user) {
    if (!user || !user.id || this.banned.has(user.id)) return;
    if (!this.memberQueue.some((u) => u.id === user.id)) this.memberQueue.push(user);
    if (this.memberQueue.length > 30) this.memberQueue.shift();
    this.guideTick();
  }
  guideTick() {
    const g = this.settings.guide;
    if (!g || !g.enabled) { this.memberQueue = []; return; }
    const now = Date.now();
    if (now - this.lastGuide < g.cooldown * 1000) return;
    if (this.memberQueue.length) this.sayGuide();
    else if (g.every > 0 && now - Math.max(this.lastGuide, this.startedAt) >= g.every * 60000) this.sayGuide();   // vắng người: nhắc định kỳ
  }
  sayGuide() {
    const g = this.settings.guide;
    const lines = (g.lines || []).filter((l) => l && l.trim());
    if (!lines.length) return;
    const q = this.memberQueue.splice(0);
    const names = q.map((u) => speakName(u.name));
    const who = !names.length ? 'cả nhà'
      : names.length === 1 ? names[0]
      : names.length === 2 ? `${names[0]} và ${names[1]}`
      : `${names[0]}, ${names[1]} và ${names.length - 2} bạn nữa`;
    const kw = (this.settings.joinKeyword || '').trim() || 'câu';
    this.guideIdx = ((this.guideIdx || 0) + 1) % lines.length;
    const text = lines[this.guideIdx].replace(/\{name\}/g, who).replace(/\{kw\}/g, kw);
    this.lastGuide = Date.now();
    this.say('guide', text, 4);
    this.fx({ type: 'notice', kind: 'guide', id: '', name: '', text: text.replace(/\s+/g, ' ').slice(0, 120) });
    return text;
  }

  // ---------- lệnh chat ----------
  // Hiện bảng thông tin trên đầu nhân vật (hoặc thông báo nếu người đó chưa vào được ao)
  info(p, user, title, lines, color = '#ffd84d') {
    if (p) this.fx({ type: 'info', id: p.id, title, lines, color });
    else this.fx({ type: 'notice', kind: 'info', id: user.id, name: user.name, text: `${user.name}: ${title} – ${lines.map((l) => l.t).join(' · ')}` });
  }

  handleCommand(user, text) {
    const n = norm(text);
    if (!n) return false;
    let m;
    const cmd =
      /^(lenh|huong dan|help|\?|menu)$/.test(n) ? ['help']
      : /^(kho moi|kho|tui moi|tui|xem moi|moi)$/.test(n) ? ['inv']
      : /^(bo moi|cat moi|thao moi)$/.test(n) ? ['unbait']
      : (m = n.match(/^(dung|chon|xai|lap)\s*(moi)?\s*(.+)$/)) ? ['use', m[3]]
      : (m = n.match(/^(doi cho|doi vi tri|chuyen cho|di chuyen|doi ben)\s*(\d+)?$/)) ? ['move', m[2]]
      : /^(xem can|can|can cau|can cua toi)$/.test(n) ? ['rod']
      : (m = n.match(/^(doi )?(nhan vat|nv|skin|doi nhan vat|doi nv|doi skin|doi ao)\s*(\d+)?$/)) ? ['skin', m[3]]
      : /^(diem|xem diem|toi|thong tin|info|hang)$/.test(n) ? ['me']
      : /^(top|bxh|xep hang|bang xep hang)$/.test(n) ? ['top']
      : null;
    if (!cmd) return false;
    const p = this.players.get(user.id) || this.touch(user);
    if (p) p.lastActive = Date.now();
    const who = p || user;
    switch (cmd[0]) {
      case 'help':
        this.info(p, user, '📜 Lệnh của bạn', [
          { t: 'câu · kéo · hụt' },
          { t: 'kho mồi · dùng [tôm/dế/hắc ma…] · bỏ mồi' },
          { t: 'xem cần · đổi chỗ [số] · nhân vật [số]' },
          { t: 'điểm · top' },
        ]);
        break;
      case 'inv': {
        if (!p) { this.info(null, user, '🎒 Kho mồi', [{ t: 'Vào ao trước đã!' }]); break; }
        const list = this.baitInvList(p);
        const lines = list.length
          ? list.map((b) => ({ t: `${b.active ? '▶ ' : '   '}${BAITS[b.tier].icon} ${BAITS[b.tier].short} ${fmtMs(b.ms)}${b.active ? ' (đang dùng)' : ''}`, c: BAITS[b.tier].color }))
          : [{ t: 'Chưa có mồi xịn. Tặng quà / follow để nhận mồi!' }];
        if (list.length > 1) lines.push({ t: 'Gõ "dùng tôm", "dùng hắc ma"… để đổi', c: '#9be7ff' });
        this.info(p, user, `🎒 Kho mồi của ${clipName(who.name)}`, lines);
        break;
      }
      case 'use': {
        if (!p) break;
        const tier = parseBait(cmd[1]);
        if (!tier) { this.info(p, user, '🪱 Không rõ loại mồi', [{ t: 'Gõ: dùng cám / tôm / dế / hắc ma / long châu' }]); break; }
        if (this.equipBait(p, tier)) {
          this.info(p, user, '🪱 Đổi mồi', [{ t: `Đang dùng ${BAITS[tier].icon} ${BAITS[tier].name} (${fmtMs(p.baitUntil - Date.now())})`, c: BAITS[tier].color }], BAITS[tier].color);
          this.saveProfile(p); this.changed();
        } else this.info(p, user, '🪱 Không có mồi này', [{ t: `Kho chưa có ${BAITS[tier].name}. Gõ "kho mồi" để xem.` }]);
        break;
      }
      case 'unbait':
        if (!p) break;
        this.stashActive(p); this.saveProfile(p); this.changed();
        this.info(p, user, '🪱 Đã cất mồi vào kho', [{ t: 'Mồi trong kho không bị trừ thời gian.' }, { t: 'Gõ "dùng [tên mồi]" để dùng lại.' }]);
        break;
      case 'rod': {
        const lv = (p && p.rod) || 0, rod = RODS[lv], next = RODS[lv + 1];
        const dia = (p && p.diamonds) || 0;
        const lines = [
          { t: `🍀 May mắn +${rod.luck} · 💪 Độ bền ${rod.str}`, c: rod.color },
          { t: `💔 Đứt dây: Hiếm ${pct(snapChance('rare', lv))} · Sử thi ${pct(snapChance('epic', lv))} · H.thoại ${pct(snapChance('legendary', lv))}` },
          { t: next ? `🪙 Đã tích ${dia} xu · Lên ${next.name}: còn ${Math.max(0, next.need - dia)} xu` : `🪙 Đã tích ${dia} xu · Cần xịn nhất rồi!` },
          ...(next && next.gift ? [{ t: `🎁 Tặng 1 ${next.giftIcon} ${next.gift} (${next.need} xu) là lên ${next.name}` }] : []),
        ];
        this.info(p, user, `🎣 ${rod.name} · ${rod.tier}`, lines, rod.color);
        break;
      }
      case 'move':
        if (p) this.moveSpot(p, cmd[1] ? Number(cmd[1]) : null);
        break;
      case 'skin': {
        if (!p || !this.settings.skinCmd) break;
        const chars = (this.assets && this.assets.chars) || [];
        if (!chars.length) break;
        let want = cmd[1] ? Number(cmd[1]) : 0;
        if (!want) {   // không ghi số: đổi sang nhân vật kế tiếp
          const cur = chars.indexOf(p.skin);
          want = chars[(cur + 1) % chars.length];
        }
        if (!chars.includes(want)) { this.info(p, user, '🧍 Không có nhân vật này', [{ t: `Chọn số từ 1 đến ${chars.length}. Ví dụ: nhân vật 2` }]); break; }
        p.skin = want; this.saveProfile(p);
        this.fx({ type: 'skin', id: p.id, name: p.name, skin: want });
        this.info(p, user, `🧍 Đổi sang nhân vật số ${want}`, [{ t: `Có ${chars.length} nhân vật · gõ "nhân vật [số]" để đổi` }]);
        this.changed();
        break;
      }
      case 'me': {
        if (!p) break;
        const board = this.leaderboard(200);
        const rank = board.findIndex((r) => r.id === p.id) + 1;
        const bait = this.baitOf(p);
        this.info(p, user, `⭐ ${clipName(p.name)}`, [
          { t: `Điểm ${p.score}${rank ? ` · Hạng #${rank}` : ''} · Đã câu ${p.catches} con` },
          { t: p.best ? `🏆 Cá to nhất: ${p.best.name} ${p.best.weight}kg` : '🏆 Chưa câu được con nào' },
          { t: `🎣 ${RODS[p.rod || 0].name}${bait ? ` · ${BAITS[bait].icon} ${BAITS[bait].short} ${fmtMs(p.baitUntil - Date.now())}` : ''}` },
        ]);
        break;
      }
      case 'top': {
        const rows = this.leaderboard(5);
        this.info(p, user, '🏆 Top 5 cần thủ', rows.map((r, i) => ({ t: `${i + 1}. ${clipName(r.name)} – ${r.score}`, c: i === 0 ? '#ffd700' : '#fff' })));
        break;
      }
    }
    return true;
  }

  // Đổi chỗ đứng: sang chỗ trống hoặc đổi chỗ với bot (không lấy chỗ người thật)
  moveSpot(p, num) {
    const now = Date.now();
    if (p.state === 'reeling' || p.tug || p.helping) { this.info(p, p, '🚶 Chưa đổi chỗ được', [{ t: 'Đang kéo cá, kéo xong rồi đổi nhé!' }]); return; }
    if (now - (p.lastMove || 0) < 8000) { this.info(p, p, '🚶 Từ từ đã', [{ t: 'Mỗi 8 giây chỉ đổi chỗ 1 lần.' }]); return; }
    const max = this.settings.maxSlots;
    const bySlot = new Map([...this.players.values()].map((x) => [x.slot, x]));
    let slot = null;
    if (num) {
      const want = num - 1;
      const occ = bySlot.get(want);
      if (want < 0 || want >= max) { this.info(p, p, '🚶 Không có chỗ này', [{ t: `Chọn số từ 1 đến ${max}.` }]); this.fx({ type: 'showSpots' }); return; }
      if (want === p.slot) { this.info(p, p, '🚶 Bạn đang đứng ở chỗ này rồi', [{ t: `Chỗ số ${num}` }]); return; }
      if (occ && !occ.isBot) { this.info(p, p, '🚶 Chỗ này có người rồi', [{ t: `${clipName(occ.name)} đang đứng ở chỗ ${num}.` }]); this.fx({ type: 'showSpots' }); return; }
      slot = want;
    } else {
      const free = [];
      for (let i = 0; i < max; i++) if (!bySlot.has(i)) free.push(i);
      const botSlots = [...this.players.values()].filter((x) => x.isBot && x.state !== 'reeling').map((x) => x.slot);
      const pool = free.length ? free : botSlots;
      if (!pool.length) { this.info(p, p, '🚶 Hết chỗ trống', [{ t: 'Chưa có chỗ nào để đổi.' }]); return; }
      slot = pick(pool);
    }
    const occ = bySlot.get(slot);
    const old = p.slot;
    if (occ && occ.isBot) { occ.slot = old; occ.state = 'cooldown'; occ.stateUntil = now + rand(1500, 2500); }
    p.slot = slot;
    p.state = 'cooldown';
    p.stateUntil = now + 1500;   // tới nơi rồi quăng câu lại
    p.lastMove = now;
    this.fx({ type: 'showSpots' });
    this.info(p, p, '🚶 Đổi chỗ', [{ t: `Đã chuyển sang chỗ số ${slot + 1}` }]);
    this.changed();
  }

  // ---------- kho mồi ----------
  // Mồi đang dùng: baitTier + baitUntil (chỉ mồi này bị trừ thời gian).
  // Mồi trong kho: p.baitInv = { [loại]: số ms còn lại } (không bị trừ thời gian).
  stashActive(p) {
    const now = Date.now();
    const cur = this.baitOf(p);
    if (cur) {
      p.baitInv = p.baitInv || {};
      p.baitInv[cur] = (p.baitInv[cur] || 0) + (p.baitUntil - now);
    }
    p.baitTier = 0; p.baitUntil = 0;
  }
  equipBait(p, tier) {
    p.baitInv = p.baitInv || {};
    if (this.baitOf(p) === tier) return true;
    if (!(p.baitInv[tier] > 0)) return false;
    this.stashActive(p);
    p.baitTier = tier;
    p.baitUntil = Date.now() + p.baitInv[tier];
    delete p.baitInv[tier];
    return true;
  }
  // Mồi đang dùng hết thì tự lấy mồi tốt nhất trong kho
  autoEquip(p) {
    const inv = p.baitInv || {};
    const best = Object.keys(inv).map(Number).filter((t) => inv[t] > 0).sort((a, b) => b - a)[0];
    if (best) { this.equipBait(p, best); this.fx({ type: 'baitup', id: p.id, name: p.name, tier: best, minutes: Math.round(p.baitUntil - Date.now()) / 60000, auto: true }); }
  }
  // Nhận mồi: cất vào kho; nếu đang không dùng mồi hoặc mồi mới xịn hơn thì dùng luôn
  giveBait(p, tier, minutes) {
    const ms = Math.max(0, minutes) * 60000;
    p.baitInv = p.baitInv || {};
    const cur = this.baitOf(p);
    if (cur === tier) p.baitUntil += ms;
    else {
      p.baitInv[tier] = Math.min((p.baitInv[tier] || 0) + ms, 600 * 60000);
      if (!cur || tier > cur) this.equipBait(p, tier);
    }
    p.baitUntil = Math.min(p.baitUntil, Date.now() + 600 * 60000);   // tối đa 10 tiếng
    this.fx({ type: 'baitup', id: p.id, name: p.name, tier, minutes });
    this.saveProfile(p);
    this.changed();
    return p.baitTier;
  }
  baitInvList(p) {
    const now = Date.now();
    const out = [];
    const cur = this.baitOf(p);
    if (cur) out.push({ tier: cur, ms: p.baitUntil - now, active: true });
    for (const [t, ms] of Object.entries(p.baitInv || {})) if (ms > 0 && Number(t) !== cur) out.push({ tier: Number(t), ms, active: false });
    return out.sort((a, b) => b.tier - a.tier);
  }

  // ---------- bot ----------
  addBot() {
    const slot = this.freeSlot();
    if (slot < 0) return;
    const used = new Set([...this.players.values()].map((p) => p.name));
    let name;
    for (let i = 0; i < 20; i++) {
      name = pick(BOT_STYLE)(pick(BOT_FIRST));
      if (!used.has(name)) break;
    }
    const p = this.makePlayer({ id: 'bot_' + ++this.botSeq, name, isBot: true, slot });
    p.score = Math.floor(rand(0, 120));
    p.catches = Math.floor(p.score / 9);
    // bot thỉnh thoảng có mồi cho giống người thật
    if (Math.random() < 0.4) {
      p.baitTier = pick([1, 1, 2, 2, 2, 3, 3, 4]);
      p.baitUntil = Date.now() + rand(1, 8) * 60000;
    }
    this.players.set(p.id, p);
    this.fx({ type: 'join', id: p.id, name: p.name, isBot: true });
    this.changed();
  }

  // Cân bằng số bot: mỗi lần chỉ thêm/bớt 1 để nhìn tự nhiên
  balance() {
    const now = Date.now();
    const s = this.settings;
    while (this.queue.length && this.freeSlot() >= 0) this.touch(this.queue.shift());
    const reals = this.realPlayers().length;
    const bots = this.bots();
    const desired = Math.max(0, Math.min(s.botCount, s.maxSlots - reals));
    if (bots.length > desired) {
      const calm = bots.filter((b) => b.state !== 'reeling').sort((a, b) => a.joinedAt - b.joinedAt);
      this.remove((calm[0] || bots[0]).id, 'bot-out');
      return;
    }
    const expired = bots.find((b) => b.leaveAt < now && b.state !== 'reeling');
    if (expired) { this.remove(expired.id, 'bot-rotate'); return; }
    if (bots.length < desired && now >= this.nextBotAt && this.freeSlot() >= 0) {
      this.addBot();
      this.nextBotAt = now + rand(900, 2500);
    }
  }

  botTalk() {
    if (!this.settings.botChat) return;
    const now = Date.now();
    for (const b of this.bots()) {
      if (now >= b.nextChatAt) {
        b.nextChatAt = now + rand(40000, 120000);
        this.fx({ type: 'chat', id: b.id, name: b.name, text: pick(BOT_CHATS) });
        return; // mỗi lượt chỉ 1 bot nói
      }
    }
  }

  // ---------- vòng lặp câu cá ----------
  tick() {
    const now = Date.now();
    const rain = now < this.rainUntil;
    let changed = this.tickTugs(now);
    for (const p of this.players.values()) {
      if (now < p.stateUntil) continue;
      changed = true;
      if (p.state === 'arrive' || p.state === 'cooldown') {
        p.state = 'waiting';
        const wait = p.pending.length || p.forceRarity
          ? rand(700, 1300)
          : (now < (p.fastUntil || 0) ? rand(1200, 2500) : (p.isBot ? rand(9000, 20000) : rand(6000, 13000)) * (rain ? 0.45 : 1))
            * BAITS[this.baitOf(p)].speed;
        p.stateUntil = now + wait;
        this.fx({ type: 'cast', id: p.id });
      } else if (p.state === 'waiting') {
        // Cá cắn: chọn cá ngay lúc này để biết kéo lâu/mạnh cỡ nào
        p.state = 'reeling';
        const fish = this.rollCatch(p, rain);
        p.hooked = fish;
        if (this.canStartTug(p, fish, now)) {
          this.startTug(p, fish);   // cá khủng: mọi người gõ kéo / hụt
        } else {
          const dur = FIGHT_MS[fish.rarity] || 2000;
          // Cá khỏe hơn cần thì có thể đứt dây giữa chừng (cá do admin ép thì không đứt)
          p.willSnap = !p.hookForced && Math.random() < snapChance(fish.rarity, p.rod || 0);
          p.stateUntil = now + (p.willSnap ? dur * rand(0.5, 0.8) : dur);
          this.fx({ type: 'bite', id: p.id, rarity: fish.rarity, size: fish.size, body: fish.body, color: fish.color, fishName: fish.name, dur });
        }
      } else if (p.state === 'reeling') {
        if (p.tug) this.endTug(p, rain);
        else if (p.willSnap) this.snapLine(p);
        else this.landCatch(p, rain);
        p.state = 'cooldown';
        p.stateUntil = now + (now < (p.fastUntil || 0) ? rand(500, 900) : rand(1800, 3200));
      }
    }
    // Mồi đang dùng hết hạn thì tự đổi sang mồi khác trong kho
    for (const p of this.realPlayers()) {
      if (p.baitTier && p.baitUntil <= now) { p.baitTier = 0; p.baitUntil = 0; this.autoEquip(p); this.saveProfile(p); changed = true; }
    }
    // Người thật im lặng quá lâu thì rời ao
    const idleMs = this.settings.idleMinutes * 60000;
    for (const p of this.realPlayers()) {
      if (now - p.lastActive > idleMs && !p.pending.length && p.state !== 'reeling') this.remove(p.id, 'idle');
    }
    if (this._wasRaining && !rain) { this._wasRaining = false; changed = true; }
    if (rain) this._wasRaining = true;
    if (changed) this.changed();
  }

  // ---------- cá khủng: kéo co ----------
  // Có được mở kéo co không: bật, đúng loại cá, 1 cá khủng mỗi lúc, qua khoảng nghỉ, bot tùy cài đặt.
  // Cá do admin ép thì bỏ qua khoảng nghỉ (để test).
  canStartTug(p, fish, now) {
    const s = this.settings, t = s.tug;
    if (!s.tugEnabled || !TUG_RARITY[fish.rarity]) return false;
    if (p.giftWin) return false;
    if (this.activeTugs().length) return false;
    if (p.isBot && !t.bots) return false;
    if (p.hookForced) return true;
    return now >= this.tugReadyAt();
  }
  tugReadyAt() { return (this.lastTugEnd || 0) + this.settings.tug.cooldown * 1000; }

  startTug(p, fish) {
    const now = Date.now();
    const st = this.settings.tug;
    const legend = fish.rarity === 'legendary';
    const cfg = { ms: (legend ? st.legendSec : st.epicSec) * 1000, pull: legend ? st.legendPull : st.epicPull };
    const str = (RODS[p.rod || 0] || RODS[0]).str;
    // cần càng khỏe so với cá thì thanh lực kéo bắt đầu càng cao
    const meter = Math.max(20, Math.min(75, 50 + (str - (FISH_POWER[fish.rarity] || 4)) * 6));
    p.tug = { meter, helpers: new Map(), saboteurs: new Map(), until: now + cfg.ms, pull: cfg.pull, forced: p.hookForced, t0: now };
    p.willSnap = false;
    p.stateUntil = p.tug.until;
    this.fx({ type: 'bite', id: p.id, rarity: fish.rarity, size: fish.size, body: fish.body, color: fish.color, fishName: fish.name, dur: cfg.ms, tug: true });
    this.fx({ type: 'bigfish', id: p.id, name: p.name, rarity: fish.rarity, rarityLabel: fish.rarityLabel, color: fish.color, until: p.tug.until });
    this.say('tug', pick([
      `${speakName(p.name)} dính cá khủng! Cả nhà gõ kéo để phụ một tay!`,
      `Cá to quá! Gõ kéo để giúp ${speakName(p.name)}, gõ hụt để phá!`,
    ]), 9);
    this.changed();
  }

  activeTugs() { return [...this.players.values()].filter((p) => p.tug); }

  // Người xem gõ "kéo" (help = true) hoặc "hụt" (help = false)
  tugAction(actor, help) {
    const tugs = this.activeTugs();
    if (!tugs.length) return false;
    const now = Date.now();
    const target = tugs.find((t) => t.id === actor.id) || tugs.sort((a, b) => b.tug.t0 - a.tug.t0)[0];
    const t = target.tug;
    const map = help ? t.helpers : t.saboteurs;
    const last = map.get(actor.id) || 0;
    if (now - last < 700) return true;   // chống spam
    map.set(actor.id, now);
    const self = actor.id === target.id;
    const step = help ? this.settings.tug.pullStep : -this.settings.tug.missStep;
    t.meter = Math.max(0, Math.min(100, t.meter + step * (self ? 1.5 : 1)));
    if (t.meter >= 100 || (t.meter <= 0 && !t.forced)) target.stateUntil = now;   // đầy hoặc cạn thì kết thúc ngay
    // nhân vật của người phụ kéo chạy sang đứng sau người câu
    const hp = this.players.get(actor.id);
    if (help && hp && !self && !hp.tug && hp.state !== 'reeling') {
      if (hp.helping !== target.id) this.fx({ type: 'help', id: hp.id, target: target.id });
      hp.helping = target.id;
      hp.state = 'cooldown';
      hp.stateUntil = t.until + 1500;
    }
    this.fx({ type: help ? 'pull' : 'sabotage', id: actor.id, target: target.id, name: actor.name });
    this.changed();
    return true;
  }

  tickTugs(now) {
    let changed = false;
    for (const p of this.activeTugs()) {
      const t = p.tug;
      t.meter = Math.max(0, t.meter - t.pull * 0.2);    // cá giằng làm tụt lực kéo
      if (t.forced) t.meter = Math.max(t.meter, 10);     // cá admin ép thì không để đứt
      // bot cũng nhảy vào phụ kéo (thỉnh thoảng phá) cho vui
      if (Math.random() < 0.09) {
        const bots = this.bots().filter((b) => b.id !== p.id && b.state !== 'reeling' && !b.tug);
        if (bots.length) this.tugAction(pick(bots), Math.random() < 0.8);
      }
      if (t.meter >= 100 || (t.meter <= 0 && !t.forced)) p.stateUntil = now;   // kết thúc sớm
      changed = true;
    }
    return changed;
  }

  endTug(p, rain) {
    const t = p.tug;
    p.tug = null;
    this.lastTugEnd = Date.now();   // bắt đầu tính khoảng nghỉ
    const success = t.forced || t.meter >= 50;
    const fish = p.hooked;
    const helperIds = [...t.helpers.keys()].filter((id) => id !== p.id);
    const sabIds = [...t.saboteurs.keys()];
    // trả người phụ kéo về chỗ
    for (const h of this.players.values()) {
      if (h.helping === p.id) { h.helping = null; h.stateUntil = Date.now() + rand(800, 1600); }
    }
    this.fx({ type: 'tugEnd', id: p.id, name: p.name, success, helpers: helperIds.length, saboteurs: sabIds.length });
    if (success) {
      const bonus = fish ? Math.max(1, Math.round(fish.points * this.settings.tug.helperBonus / 100)) : 5;
      for (const id of helperIds) {
        const h = this.players.get(id);
        if (h) { h.score += bonus; this.saveProfile(h); }
      }
      this.landCatch(p, rain);
      if (helperIds.length) {
        this.fx({ type: 'notice', kind: 'tug', id: p.id, name: p.name, text: `💪 ${helperIds.length} người phụ kéo, mỗi người +${bonus} điểm!` });
        this.say('tug', `Kéo thành công! Cảm ơn ${helperIds.length} người đã phụ kéo!`, 7);
      }
    } else {
      for (const id of sabIds) {
        const s = this.players.get(id);
        if (s && id !== p.id) { s.score += 10; this.saveProfile(s); }
      }
      this.snapLine(p);
    }
    this.changed();
  }

  rollCatch(p, rain) {
    let luck = p.isBot ? 0 : 0.5;
    if (rain) luck += 0.5;
    luck += (RODS[p.rod || 0] || RODS[0]).luck;
    luck += BAITS[this.baitOf(p)].luck;
    if (p.pending.length) luck += p.pending.shift();
    p.hookForced = !!p.forceRarity;
    const fish = rollFish(luck, p.forceRarity);
    p.forceRarity = null;
    return fish;
  }

  // Lưu cần câu, xu đã tặng, điểm của người thật
  saveProfile(p) {
    if (p.isBot) return;
    const b = this.board[p.id] || { id: p.id, score: 0, catches: 0, best: null };
    Object.assign(b, { name: p.name, avatar: p.avatar, sim: p.sim, score: p.score, catches: p.catches,
      best: p.best, rod: p.rod || 0, skin: p.skin || 0, diamonds: p.diamonds || 0, baitTier: p.baitTier || 0, baitUntil: p.baitUntil || 0, baitInv: p.baitInv || {} });
    this.board[p.id] = b;
    store.save('leaderboard', this.board);
  }

  rodUp(p, level) {
    p.rod = Math.max(0, Math.min(RODS.length - 1, level));
    const rod = RODS[p.rod];
    this.fx({ type: 'rodup', id: p.id, name: p.name, level: p.rod, rod: rod.name, tier: rod.tier, color: rod.color });
    this.fx({ type: 'notice', kind: 'rod', id: p.id, name: p.name, text: `⚡ ${p.name} ĐỘT PHÁ! Nhận ${rod.name} (${rod.tier}) 🎣` });
    this.say('rod', `Chúc mừng ${speakName(p.name)} đột phá, nhận được ${rod.name}, ${rod.tier}!`, 8);
    this.changed();
  }

  setRod(id, level) {
    const p = this.players.get(id);
    if (!p) throw new Error('Không tìm thấy người chơi');
    if (level > (p.rod || 0)) this.rodUp(p, level);
    else { p.rod = Math.max(0, level); this.changed(); }
    this.saveProfile(p);
  }

  // Cá giật đứt dây và thoát mất
  snapLine(p) {
    const fish = p.hooked;
    p.hooked = null;
    p.willSnap = false;
    this.fx({ type: 'snap', id: p.id, name: p.name, fish: fish && { name: fish.name, rarity: fish.rarity, rarityLabel: fish.rarityLabel, color: fish.color, size: fish.size } });
    if (fish) {
      const label = fish.rarity === 'legendary' ? 'con cá huyền thoại' : fish.rarity === 'epic' ? 'con cá sử thi' : 'con cá hiếm';
      this.say('snap', pick([
        `Ôi tiếc quá! ${speakName(p.name)} bị đứt dây, ${label} đã thoát mất!`,
        `Đứt dây rồi! ${label.charAt(0).toUpperCase() + label.slice(1)} quá khỏe so với cần của ${speakName(p.name)}!`,
      ]), 6);
    }
  }

  landCatch(p, rain) {
    const fish = p.hooked || this.rollCatch(p, rain);
    p.hooked = null;
    const gw = p.giftWin && p.hookForced ? p.giftWin : null;
    if (gw) {
      p.giftWin = null;
      fish.points = fish.points * gw.mult + (gw.bonus || 0);
      fish.win = { label: gw.jackpot ? 'NỔ HŨ!' : WIN_LABEL[fish.rarity] || 'THẮNG!', mult: gw.mult, coins: gw.coins, gift: gw.giftName, count: gw.count, jackpot: gw.jackpot, bonus: gw.bonus || 0 };
    }
    if (Date.now() < this.goldUntil) { fish.points *= 2; fish.gold = true; }
    p.score += fish.points;
    p.catches++;
    if (!p.best || fish.points > p.best.points) {
      p.best = { name: fish.name, rarity: fish.rarity, weight: fish.weight, points: fish.points };
    }
    this.saveProfile(p);
    this.fx({ type: 'catch', id: p.id, name: p.name, isBot: p.isBot, fish });
    if (fish.win) {
      this.fx({ type: 'bigwin', id: p.id, name: p.name, avatar: p.avatar, fish });
      const kg = String(fish.weight).replace('.', ' phẩy ');
      this.say('rare', fish.win.jackpot
        ? `Nổ hũ! ${speakName(p.name)} câu được ${fish.name} ${kg} ký, cộng ${fish.points} điểm!`
        : pick([
          `${fish.win.label === 'SIÊU THẮNG!' ? 'Siêu thắng' : fish.win.label === 'THẮNG LỚN!' ? 'Thắng lớn' : 'Thắng rồi'}! ${speakName(p.name)} câu được ${fish.name} ${kg} ký, nhân ${fish.win.mult} điểm!`,
          `Chúc mừng ${speakName(p.name)}! ${fish.name} ${kg} ký, được ${fish.points} điểm!`,
        ]), 9);
    } else if (fish.rarity === 'epic' || fish.rarity === 'legendary') {
      const kg = String(fish.weight).replace('.', ' phẩy ');
      this.say('rare', fish.rarity === 'legendary'
        ? `Huyền thoại! ${speakName(p.name)} vừa câu được ${fish.name} nặng ${kg} ký!`
        : `Tuyệt vời! ${speakName(p.name)} câu được ${fish.name} ${kg} ký!`, 6);
    }
  }

  // ---------- admin ----------
  forceCatch(id, rarity) {
    const p = this.players.get(id);
    if (!p) throw new Error('Không tìm thấy người chơi');
    p.forceRarity = RARITY[rarity] ? rarity : null;
    if (p.state === 'reeling' && p.forceRarity) { p.hooked = rollFish(0, p.forceRarity); p.forceRarity = null; p.willSnap = false; return; }
    if (p.state === 'waiting') p.stateUntil = Date.now() + 300;
    else if (p.state !== 'reeling') p.stateUntil = Date.now();
    if (!p.forceRarity) p.pending.push(0);
  }

  kick(id) { this.remove(id, 'kick'); }

  ban(id) {
    const p = this.players.get(id);
    if (p && p.isBot) throw new Error('Bot thì dùng Kick');
    this.banned.add(id);
    this.queue = this.queue.filter((u) => u.id !== id);
    store.save('banned', { list: [...this.banned] });
    this.remove(id, 'ban');
    this.changed();
  }

  unban(id) {
    this.banned.delete(id);
    store.save('banned', { list: [...this.banned] });
    this.changed();
  }

  clearBots() {
    for (const b of this.bots()) this.remove(b.id, 'bot-out');
    this.settings.botCount = 0;
    store.save('settings', this.settings);
  }

  resetBoard() {
    this.board = {};
    for (const p of this.players.values()) { p.score = 0; p.catches = 0; p.best = null; }
    store.save('leaderboard', this.board);
    this.changed();
  }

  setSettings(input = {}) {
    const s = this.settings;
    const num = (v, lo, hi, d) => {
      const n = Math.round(Number(v));
      return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
    };
    if ('title' in input) s.title = String(input.title).slice(0, 40);
    if (input.resetSpots) s.spots = DEFAULT_SPOTS.map((p) => ({ ...p }));
    if (Array.isArray(input.spots)) {
      const spots = input.spots
        .map((p) => ({ x: num(p && p.x, 0, 2160, NaN), y: num(p && p.y, 0, 1920, NaN) }))
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
        .slice(0, 40);
      if (spots.length < 2) throw new Error('Cần ít nhất 2 điểm đứng');
      s.spots = spots;
    }
    if ('charScale' in input) s.charScale = num(input.charScale, 50, 150, s.charScale);
    if ('mapWide' in input) s.mapWide = !!input.mapWide;
    if ('skinCmd' in input) s.skinCmd = !!input.skinCmd;
    if ('map' in input && /^[\w.-]+\.(webp|png|jpe?g)$/i.test(String(input.map)) && input.map !== s.map) {
      // đổi bản đồ: cất chỗ đứng của bản đồ cũ, lấy chỗ đứng đã lưu của bản đồ mới (nếu có)
      s.spotsByMap = s.spotsByMap || {};
      s.spotsByMap[s.map || 'map.webp'] = s.spots.map((p) => ({ ...p }));
      s.map = String(input.map);
      const saved = s.spotsByMap[s.map];
      if (!Array.isArray(input.spots) && Array.isArray(saved) && saved.length >= 2) s.spots = saved.map((p) => ({ ...p }));
    }
    if ('maxSlots' in input) s.maxSlots = num(input.maxSlots, 2, 40, s.maxSlots);
    if (!Array.isArray(s.spots) || s.spots.length < 2) s.spots = DEFAULT_SPOTS.map((p) => ({ ...p }));
    this.fitSpotsToWidth();
    s.maxSlots = Math.min(s.maxSlots, s.spots.length);
    if ('botCount' in input) s.botCount = num(input.botCount, 0, 40, s.botCount);
    s.spotsByMap = s.spotsByMap || {};
    s.spotsByMap[s.map || 'map.webp'] = s.spots.map((p) => ({ ...p }));
    if ('idleMinutes' in input) s.idleMinutes = num(input.idleMinutes, 1, 120, s.idleMinutes);
    if ('likeGoal' in input) s.likeGoal = num(input.likeGoal, 10, 1000000, s.likeGoal);
    if ('rainSeconds' in input) s.rainSeconds = num(input.rainSeconds, 5, 600, s.rainSeconds);
    if ('likeSeconds' in input) { const v = Number(input.likeSeconds); if (Number.isFinite(v)) s.likeSeconds = Math.max(0, Math.min(10, v)); }
    if ('likeMaxSeconds' in input) s.likeMaxSeconds = num(input.likeMaxSeconds, 0, 600, s.likeMaxSeconds);
    if ('showBotsOnBoard' in input) s.showBotsOnBoard = !!input.showBotsOnBoard;
    if ('botChat' in input) s.botChat = !!input.botChat;
    if ('tugEnabled' in input) s.tugEnabled = !!input.tugEnabled;
    if (input.giftTiers && typeof input.giftTiers === 'object') {
      // ô tên quà để trống -> tự điền tên quà TikTok VN đúng với số xu
      if (!input.giftTiers.reset) for (const k of ['rods', 'baits']) for (const t of input.giftTiers[k] || []) {
        if (t && !String(t.gift || '').trim()) Object.assign(t, giftLabelFor(Math.max(1, Math.round(Number(t.coins)) || 1)));
      }
      applyGiftTiers(input.giftTiers.reset ? GIFT_DEFAULTS : input.giftTiers);
      s.giftTiers = {
        rods: RODS.slice(1).map((r) => ({ gift: r.gift, icon: r.giftIcon, coins: r.need })),
        baits: BAITS.slice(2).map((b) => ({ gift: b.gift, icon: b.giftIcon, coins: b.minGift })),
      };
    }
    if (input.guide && typeof input.guide === 'object') {
      const gd = { ...s.guide };
      if ('enabled' in input.guide) gd.enabled = !!input.guide.enabled;
      if ('cooldown' in input.guide) gd.cooldown = num(input.guide.cooldown, 5, 3600, gd.cooldown);
      if ('every' in input.guide) gd.every = num(input.guide.every, 0, 120, gd.every);
      if (Array.isArray(input.guide.lines)) gd.lines = input.guide.lines.map((l) => String(l).trim().slice(0, 300)).filter(Boolean).slice(0, 20);
      if (input.guide.resetLines) gd.lines = [...DEFAULT_SETTINGS.guide.lines];
      s.guide = gd;
    }
    if (input.music && typeof input.music === 'object') {
      const mu = { ...s.music };
      if ('enabled' in input.music) mu.enabled = !!input.music.enabled;
      if ('ambience' in input.music) mu.ambience = !!input.music.ambience;
      if ('volume' in input.music) { const v = Number(input.music.volume); if (Number.isFinite(v)) mu.volume = Math.max(0, Math.min(1, v)); }
      s.music = mu;
    }
    if (input.win && typeof input.win === 'object') {
      const w = { ...s.win };
      if (input.win.reset) Object.assign(w, DEFAULT_SETTINGS.win);
      for (const [k, [lo, hi]] of Object.entries(WIN_LIMITS)) {
        if (k in input.win) { const v = Number(input.win[k]); if (Number.isFinite(v)) w[k] = Math.round(Math.max(lo, Math.min(hi, v))); }
      }
      if ('enabled' in input.win) w.enabled = !!input.win.enabled;
      if ('jackpot' in input.win) w.jackpot = !!input.win.jackpot;
      s.win = w;
    }
    if (input.fx && typeof input.fx === 'object') {
      const f = { ...s.fx };
      for (const k of ['storm', 'dayNight', 'fireworks', 'jumps', 'aura']) if (k in input.fx) f[k] = !!input.fx[k];
      if ('cycleMin' in input.fx) f.cycleMin = num(input.fx.cycleMin, 2, 120, f.cycleMin);
      s.fx = f;
    }
    if (input.cam && typeof input.cam === 'object') {
      const c = { ...s.cam };
      if (input.cam.reset) Object.assign(c, DEFAULT_SETTINGS.cam);
      for (const [k, [lo, hi]] of Object.entries(CAM_LIMITS)) {
        if (k in input.cam) { const v = Number(input.cam[k]); if (Number.isFinite(v)) c[k] = Math.max(lo, Math.min(hi, v)); }
      }
      if ('join' in input.cam) c.join = !!input.cam.join;
      if ('tour' in input.cam) c.tour = !!input.cam.tour;
      s.cam = c;
    }
    if (input.tug && typeof input.tug === 'object') {
      const t = { ...s.tug };
      for (const [k, [lo, hi]] of Object.entries(TUG_LIMITS)) {
        if (k in input.tug) { const v = Number(input.tug[k]); if (Number.isFinite(v)) t[k] = Math.max(lo, Math.min(hi, v)); }
      }
      if ('bots' in input.tug) t.bots = !!input.tug.bots;
      s.tug = t;
    }
    if ('joinKeyword' in input) s.joinKeyword = String(input.joinKeyword).slice(0, 30);
    if ('tiktokUser' in input) s.tiktokUser = String(input.tiktokUser).trim();
    if ('signApiKey' in input) s.signApiKey = String(input.signApiKey).trim();
    if (input.tts && typeof input.tts === 'object') {
      const t = { ...s.tts };
      if ('enabled' in input.tts) t.enabled = !!input.tts.enabled;
      if ('voice' in input.tts) t.voice = String(input.tts.voice).slice(0, 120);
      if ('engine' in input.tts && ['edge-hoaimy', 'google', 'edge-namminh', 'browser', 'eleven', 'win-an'].includes(input.tts.engine)) t.engine = input.tts.engine;
      // API key ElevenLabs: chỉ lưu trên server, không bao giờ gửi ra trình duyệt
      if (typeof input.tts.elevenKey === 'string' && input.tts.elevenKey.trim()) t.elevenKey = input.tts.elevenKey.trim().slice(0, 200);
      if (input.tts.clearElevenKey) t.elevenKey = '';
      if ('elevenVoice' in input.tts) t.elevenVoice = String(input.tts.elevenVoice || '').trim().replace(/[^A-Za-z0-9]/g, '').slice(0, 40);
      if ('rate' in input.tts) t.rate = Math.max(0.6, Math.min(1.6, Number(input.tts.rate) || 1));
      if ('pitch' in input.tts) t.pitch = Math.max(0.5, Math.min(1.8, Number(input.tts.pitch) || 1));
      if ('keepPitch' in input.tts) t.keepPitch = !!input.tts.keepPitch;
      if ('volume' in input.tts) t.volume = Math.max(0, Math.min(1, Number(input.tts.volume)));
      for (const k of TTS_KEYS) if (k in input.tts) t[k] = !!input.tts[k];
      s.tts = t;
    }
    // Giảm số chỗ: bot ra trước, người thật dời chỗ hoặc vào hàng chờ
    for (const p of [...this.players.values()]) {
      if (p.slot < s.maxSlots) continue;
      if (p.isBot) { this.remove(p.id, 'bot-out'); continue; }
      const slot = this.freeSlot();
      if (slot >= 0) p.slot = slot;
      else { this.remove(p.id, 'rotated'); this.enqueue({ id: p.id, name: p.name, avatar: p.avatar, sim: p.sim }); }
    }
    store.save('settings', s);
    this.changed();
  }

  // Bản đồ rộng: nửa phải chưa có chỗ đứng nào thì chép chỗ đứng của nửa trái sang (lật gương), số chỗ gấp đôi.
  // Tắt bản đồ rộng thì bỏ các chỗ ở nửa phải.
  fitSpotsToWidth() {
    const s = this.settings;
    if (s.mapWide) {
      if (!s.spots.some((p) => p.x >= 1080)) {
        const left = s.spots.slice(0, 20);
        const used = Math.min(s.maxSlots || left.length, left.length);
        // xen kẽ trái/phải để người chơi rải đều 2 nửa ao
        s.spots = left.flatMap((p) => [p, { x: 2160 - p.x, y: p.y }]);
        s.maxSlots = Math.min(40, used * 2);
      }
    } else if (s.spots.some((p) => p.x >= 1080)) {
      const left = s.spots.filter((p) => p.x < 1080);
      if (left.length >= 2) s.spots = left;
    }
  }

  // Bảng đại gia: tổng xu đã tặng của người thật ĐANG ở trong ao (rời ao thì mất tên trên bảng),
  // người số 1 được đội vương miện
  gifters(limit = 5) {
    return this.realPlayers().filter((p) => p.diamonds > 0)
      .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, coins: p.diamonds }))
      .sort((a, b) => b.coins - a.coins).slice(0, limit);
  }

  // Bảng xếp hạng chỉ tính người đang ở trong ao. Ai im quá idleMinutes bị cho rời ao thì mất tên trên bảng
  // (điểm vẫn được lưu, vào lại là hiện lại điểm cũ)
  leaderboard(limit = 20) {
    const rows = [];
    if (this.settings.showBotsOnBoard) {
      for (const b of this.bots()) rows.push({ id: b.id, name: b.name, avatar: '', score: b.score, catches: b.catches, best: b.best, rod: b.rod, isBot: true });
    }
    for (const p of this.realPlayers()) rows.push({ id: p.id, name: p.name, avatar: p.avatar, sim: p.sim, score: p.score, catches: p.catches, best: p.best, rod: p.rod, isBot: false });
    return rows.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  snapshot() {
    const { signApiKey, ...pub } = this.settings;
    const { elevenKey, ...ttsPub } = pub.tts || {};
    return {
      now: Date.now(),
      settings: { ...pub, tts: { ...ttsPub, hasElevenKey: !!elevenKey }, hasApiKey: !!signApiKey },
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, sim: p.sim, slot: p.slot,
        score: p.score, catches: p.catches, best: p.best, state: p.state,
        lastActive: p.lastActive, joinedAt: p.joinedAt, pending: p.pending.length,
        baitTier: this.baitOf(p), baitUntil: p.baitUntil || 0, fastUntil: p.fastUntil || 0,
        rod: p.rod || 0, diamonds: p.diamonds || 0, skin: p.skin || 0,
        helping: p.helping || null,
        baitInv: p.isBot ? {} : p.baitInv || {},
      })),
      tugs: this.activeTugs().map((p) => ({
        id: p.id, name: p.name, meter: Math.round(p.tug.meter), until: p.tug.until,
        helpers: p.tug.helpers.size, saboteurs: p.tug.saboteurs.size,
        rarity: p.hooked && p.hooked.rarity, color: p.hooked && p.hooked.color, label: p.hooked && p.hooked.rarityLabel,
      })),
      rods: RODS,
      baits: BAITS,
      tugReadyAt: this.tugReadyAt(),
      board: this.leaderboard(),
      queue: this.queue.map((u) => ({ id: u.id, name: u.name })),
      banned: [...this.banned],
      likeEnergy: this.likeEnergy,
      likeGoal: this.settings.likeGoal,
      rainUntil: this.rainUntil,
      jackpot: this.jackpot,
      goldUntil: this.goldUntil,
      gifters: this.gifters(),
      assets: this.assets || { chars: [], maps: [] },
    };
  }
}

module.exports = { Game };
