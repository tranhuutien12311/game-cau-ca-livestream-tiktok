// Bảng cá và cách tính độ may mắn
const RARITY = {
  junk:      { label: 'Rác',         color: '#a3adb8', base: 7 },
  common:    { label: 'Thường',      color: '#e6eef5', base: 55 },
  uncommon:  { label: 'Khá',         color: '#5ee08a', base: 23 },
  rare:      { label: 'Hiếm',        color: '#4cc3ff', base: 10 },
  epic:      { label: 'Sử thi',      color: '#c58cff', base: 3 },
  legendary: { label: 'Huyền thoại', color: '#ffc93c', base: 0.5 },
};

// Mỗi điểm may mắn làm thay đổi tỉ lệ của từng loại
const LUCK_MULT = { junk: -0.18, common: -0.09, uncommon: 0.08, rare: 0.35, epic: 0.8, legendary: 1.2 };

const FISH = [
  { name: 'Chiếc dép tổ ong', rarity: 'junk', min: 0.2, max: 0.4, pts: 1, body: '#7c8a99', size: 34 },
  { name: 'Lon nước ngọt',    rarity: 'junk', min: 0.1, max: 0.2, pts: 1, body: '#d34b4b', size: 28 },
  { name: 'Cá rô',            rarity: 'common', min: 0.1, max: 0.5, pts: 5,  body: '#8a9a5b', size: 34 },
  { name: 'Cá diếc',          rarity: 'common', min: 0.1, max: 0.6, pts: 5,  body: '#b8b07a', size: 34 },
  { name: 'Cá chép',          rarity: 'common', min: 0.5, max: 3,   pts: 8,  body: '#e0913a', size: 42 },
  { name: 'Cá rô phi',        rarity: 'common', min: 0.3, max: 1.5, pts: 7,  body: '#7d8f8f', size: 38 },
  { name: 'Cá trê',           rarity: 'uncommon', min: 0.5, max: 2.5, pts: 15, body: '#5b4a3a', size: 46 },
  { name: 'Cá lóc',           rarity: 'uncommon', min: 1,   max: 4,   pts: 18, body: '#3f5a3a', size: 50 },
  { name: 'Cá basa',          rarity: 'uncommon', min: 1,   max: 5,   pts: 16, body: '#9fb3c8', size: 50 },
  { name: 'Cá hồi',           rarity: 'rare', min: 2,  max: 8,  pts: 40, body: '#f08a6c', size: 56 },
  { name: 'Cá chình',         rarity: 'rare', min: 1,  max: 6,  pts: 45, body: '#4b5d4f', size: 60 },
  { name: 'Cá tầm',           rarity: 'rare', min: 5,  max: 20, pts: 55, body: '#6d7f99', size: 62 },
  { name: 'Cá ngừ đại dương', rarity: 'epic', min: 20, max: 80, pts: 120, body: '#2e5c9a', size: 70 },
  { name: 'Cá mập con',       rarity: 'epic', min: 15, max: 60, pts: 150, body: '#7b8fa6', size: 72 },
  { name: 'Cá hô',            rarity: 'epic', min: 30, max: 150, pts: 170, body: '#8a8f6a', size: 78 },
  { name: 'Cá đuối sông',     rarity: 'epic', min: 20, max: 90,  pts: 150, body: '#6b5d4f', size: 76 },
  { name: 'Cá rồng vàng',     rarity: 'legendary', min: 5,   max: 15,  pts: 500, body: '#f4c430', size: 76 },
  { name: 'Thủy quái hồ sâu', rarity: 'legendary', min: 100, max: 300, pts: 800, body: '#3b2f6b', size: 84 },
  { name: 'Cá tra dầu',       rarity: 'legendary', min: 120, max: 350, pts: 900, body: '#5f6f7f', size: 88 },
  { name: 'Cá sủ vàng',       rarity: 'legendary', min: 20,  max: 60,  pts: 700, body: '#d9a441', size: 80 },
];

function pickRarity(luck) {
  const entries = Object.entries(RARITY).map(([key, r]) => [
    key,
    r.base * Math.max(0.08, 1 + LUCK_MULT[key] * luck),
  ]);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let x = Math.random() * total;
  for (const [key, w] of entries) {
    x -= w;
    if (x <= 0) return key;
  }
  return 'common';
}

function rollFish(luck = 0, forcedRarity = null) {
  const rarity = RARITY[forcedRarity] ? forcedRarity : pickRarity(luck);
  const list = FISH.filter((f) => f.rarity === rarity);
  const f = list[Math.floor(Math.random() * list.length)];
  const frac = Math.pow(Math.random(), 1.6);
  const weight = f.min + (f.max - f.min) * frac;
  return {
    name: f.name,
    rarity,
    rarityLabel: RARITY[rarity].label,
    color: RARITY[rarity].color,
    body: f.body,
    size: f.size,
    weight: Math.round(weight * 10) / 10,
    points: Math.round(f.pts * (1 + frac)),
  };
}

// Cần câu: lên cấp theo tổng XU (giá quà TikTok) đã tặng. gift = quà mốc để ghi lên màn hình. luck = cộng may mắn, str = độ bền dây.
const RODS = [
  { name: 'Phàm Trúc Cần',  tier: 'Phàm phẩm',  el: 'Trúc',  need: 0,    gift: '', giftIcon: '', luck: 0,   str: 1, color: '#e8dcc0' },
  { name: 'Thanh Mộc Cần',  tier: 'Linh phẩm',  el: 'Mộc',   need: 30,   gift: 'Bánh vòng', giftIcon: '🍩', luck: 0.7, str: 2, color: '#9be37a' },
  { name: 'Lôi Văn Cần',    tier: 'Huyền phẩm', el: 'Lôi',   need: 99,   gift: 'Mũ và ria mép', giftIcon: '🤠', luck: 1.5, str: 3, color: '#5ec8ff' },
  { name: 'Hàn Băng Cần',   tier: 'Địa phẩm',   el: 'Băng',  need: 199,  gift: 'Tim', giftIcon: '💗', luck: 2.5, str: 4, color: '#e6ecf5' },
  { name: 'Xích Kim Cần',   tier: 'Thiên phẩm', el: 'Hỏa',   need: 500,  gift: '5 Bó hoa', giftIcon: '💐', luck: 3.5, str: 5, color: '#ffd84d' },
  { name: 'Cửu Long Thần Cần', tier: 'Thần phẩm', el: 'Long', need: 1000, gift: 'Thiên hà', giftIcon: '🌌', luck: 5,   str: 6, color: '#ff6ad5' },
];
function rodLevelFor(diamonds) {
  let lv = 0;
  RODS.forEach((r, i) => { if (diamonds >= r.need) lv = i; });
  return lv;
}
// Mồi câu: có thời hạn. luck = cộng may mắn, speed = hệ số thời gian chờ cá cắn (nhỏ hơn = nhanh hơn)
// minGift = quà có giá từ bao nhiêu XU thì được mồi này, gift = quà mốc để ghi lên màn hình, minutes = số phút cho mỗi món quà
const BAITS = [
  { name: 'Mồi Phàm Giun',  short: 'Giun', tier: 'Phàm phẩm',      icon: '🪱', luck: 0,   speed: 1,    color: '#c8b8a0', minGift: null, minutes: 0 },
  { name: 'Mồi Linh Cám',   short: 'Linh Cám', tier: 'Linh phẩm',       icon: '🌾', luck: 0.8, speed: 0.9,  color: '#e9d38c', minGift: null, minutes: 3 },
  { name: 'Mồi Huyết Tôm',  short: 'Huyết Tôm', tier: 'Huyền phẩm',       icon: '🦐', luck: 1.5, speed: 0.85, color: '#ff4d5e', minGift: 1,    minutes: 1,  gift: 'Hoa hồng', giftIcon: '🌹' },
  { name: 'Mồi Lôi Dế',     short: 'Lôi Dế', tier: 'Địa phẩm',        icon: '🦗', luck: 2.5, speed: 0.8,  color: '#5cc8ff', minGift: 5,    minutes: 3,  gift: 'Bắn tim', giftIcon: '🫰' },
  { name: 'Hắc Ma Đan',     short: 'Hắc Ma Đan', tier: 'Thiên phẩm',    icon: '🔮', luck: 3.5, speed: 0.7,  color: '#c39bff', minGift: 20,   minutes: 5,  gift: 'Nước hoa', giftIcon: '🧴' },
  { name: 'Thần Long Châu', short: 'Long Châu', tier: 'Thần phẩm', icon: '🐉', luck: 5,   speed: 0.6,  color: '#ffd84d', minGift: 100,  minutes: 10, gift: 'Thả tim', giftIcon: '🫶' },
];
const BAIT_FOLLOW = 1; // follow/share được Mồi Cám
function baitForGift(diamondsEach) {
  let tier = 2;
  BAITS.forEach((b, i) => { if (b.minGift != null && diamondsEach >= b.minGift) tier = i; });
  return tier;
}

// Sức kéo của cá: cá càng hiếm càng khỏe
const FISH_POWER = { junk: 0, common: 1, uncommon: 2, rare: 3, epic: 4.5, legendary: 6 };
// Xác suất đứt dây: chỉ cá Hiếm trở lên; cá khỏe hơn cần thì rất dễ đứt
function snapChance(rarity, rodLevel) {
  const pw = FISH_POWER[rarity] || 0;
  if (pw < 3) return 0;
  const str = (RODS[rodLevel] || RODS[0]).str;
  return Math.max(0.03, Math.min(0.85, (pw - str) * 0.18 + 0.05));
}

// Quà càng nhiều xu càng may mắn (tối đa 10)
function luckFromDiamonds(d) {
  return Math.min(10, Math.log2(Math.max(1, d) + 1) * 1.5);
}

// Mốc mặc định (để admin bấm "Mặc định") và áp mốc tùy chỉnh từ cài đặt
const GIFT_DEFAULTS = {
  rods: RODS.slice(1).map((r) => ({ gift: r.gift, icon: r.giftIcon, coins: r.need })),
  baits: BAITS.slice(2).map((b) => ({ gift: b.gift, icon: b.giftIcon, coins: b.minGift })),
};
// Quà trong bảng quà TikTok Việt Nam (tên hiện trên app, giá xu). Dùng để gợi ý tên quà đúng với số xu.
const TIKTOK_GIFTS_VN = [
  { gift: 'Hoa hồng', icon: '🌹', coins: 1 }, { gift: 'Bắn tim', icon: '🫰', coins: 5 },
  { gift: 'Ngón tay thần thánh', icon: '🙌', coins: 6 }, { gift: 'Cỏ bốn lá', icon: '🍀', coins: 10 },
  { gift: 'Hoan hô!', icon: '🎉', coins: 15 }, { gift: 'Nước hoa', icon: '🧴', coins: 20 },
  { gift: 'Bánh vòng', icon: '🍩', coins: 30 }, { gift: 'Mũ và ria mép', icon: '🤠', coins: 99 },
  { gift: 'Thả tim', icon: '🫶', coins: 100 }, { gift: 'Bó hoa', icon: '💐', coins: 100 },
  { gift: 'Tim', icon: '💗', coins: 199 }, { gift: 'Thiên hà', icon: '🌌', coins: 1000 },
];
// Tên quà cho đúng số xu: đúng 1 món, không có thì 2 món cộng lại, không nữa thì ghi số xu
function giftLabelFor(coins) {
  const one = TIKTOK_GIFTS_VN.find((g) => g.coins === coins);
  if (one) return { gift: one.gift, icon: one.icon };
  const list = [...TIKTOK_GIFTS_VN].sort((a, b) => b.coins - a.coins);
  // ưu tiên "N món giống nhau" (ngắn, dễ hiểu), rồi tới 2 món khác nhau
  for (const a of list) { const n = coins / a.coins; if (Number.isInteger(n) && n > 1 && n <= 5) return { gift: `${n} ${a.gift}`.slice(0, 24), icon: a.icon }; }
  for (const a of list) for (const b of list) {
    const t = `${a.gift} + ${b.gift}`;
    if (b.coins < a.coins && a.coins + b.coins === coins && t.length <= 22) return { gift: t, icon: a.icon + b.icon };
  }
  return { gift: `Tổng ${coins} xu`, icon: '🪙' };
}
// Tên quà kiểu cũ (bản trước) -> đổi sang tên đúng trong bảng quà TikTok VN, giữ nguyên số xu đã chỉnh
const OLD_GIFT_NAMES = ['Bánh Donut', 'Mũ', 'Chó Corgi', 'Súng Tiền', 'Thiên Hà', 'Hoa Hồng', 'Tim Ngón Tay', 'Nước Hoa', 'Tim Bàn Tay'];
function migrateGiftNames(cfg) {
  let changed = false;
  for (const key of ['rods', 'baits']) for (const t of (cfg && cfg[key]) || []) {
    if (t && OLD_GIFT_NAMES.includes(t.gift)) { Object.assign(t, giftLabelFor(Math.round(Number(t.coins)) || 1)); changed = true; }
  }
  return changed;
}
function applyGiftTiers(cfg) {
  const put = (list, arr, key) => (arr || []).forEach((t, i) => {
    const o = list[i]; if (!o || !t) return;
    if (t.gift != null) o.gift = String(t.gift).slice(0, 24);
    if (t.icon != null) o.giftIcon = String(t.icon).slice(0, 8);
    const c = Math.round(Number(t.coins)); if (Number.isFinite(c) && c >= 1) o[key] = Math.min(1000000, c);
  });
  put(RODS.slice(1), cfg && cfg.rods, 'need');
  put(BAITS.slice(2), cfg && cfg.baits, 'minGift');
}

module.exports = { GIFT_DEFAULTS, applyGiftTiers, migrateGiftNames, giftLabelFor, TIKTOK_GIFTS_VN,  RARITY, FISH, RODS, BAITS, BAIT_FOLLOW, FISH_POWER, rollFish, luckFromDiamonds, rodLevelFor, snapChance, baitForGift };
