// Màn hình game câu cá kiểu bản đồ nhìn từ trên xuống, 1080x1920
(() => {
  const W = 1080, H = 1920;
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  // Vẽ đúng bằng số điểm ảnh thật của cửa sổ (không vẽ 1080x1920 rồi thu nhỏ) để hình sắc nét hơn
  // khi LIVE Studio chụp cửa sổ. Thêm ?full vào địa chỉ để luôn vẽ đủ 1080x1920.
  let RS = 1;
  function fit() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    const dpr = window.devicePixelRatio || 1;
    RS = /[?&](full|studio)/.test(location.search) ? 1 : Math.min(1, s * dpr);
    cv.width = Math.round(W * RS);
    cv.height = Math.round(H * RS);
    cv.style.width = W * s + 'px';
    cv.style.height = H * s + 'px';
  }
  addEventListener('resize', fit);
  fit();

  const DEBUG = /[?&]debug/.test(location.search);
  // ?studio: chạy trong nguồn "Liên kết" của TikTok LIVE Studio (vẽ đủ 1080x1920, không hiện dòng nhắc bấm)
  const STUDIO = /[?&]studio/.test(location.search);
  const FONT = '"Segoe UI", "Segoe UI Emoji", Roboto, Arial, sans-serif';
  const RARE_BANNER = { epic: 1, legendary: 1 };
  const rand = (a, b) => a + Math.random() * (b - a);

  let S = { players: [], board: [], settings: { maxSlots: 12, title: '', spots: [] }, likeEnergy: 0, likeGoal: 500, rainUntil: 0, queue: [], now: Date.now() };
  let skew = 0;
  const ents = new Map();
  const flyers = [], popups = [], banners = [], feed = [], ripples = [], toasts = [], drops = [], sparkles = [], hearts = [];
  // tim bay lên từ nhân vật khi thả tim
  function drawHearts(now) {
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i]; const age = now - h.t0;
      if (age < 0) continue;
      if (age > 1400) { hearts.splice(i, 1); continue; }
      const k = age / 1400;
      ctx.save(); ctx.globalAlpha = 1 - k;
      text(h.icon || '❤️', h.x + h.vx * k + Math.sin(age / 120) * 6, h.y - k * 110, h.s * (0.7 + k * 0.5), '#ff4d8d');
      ctx.restore();
    }
  }

  // ================= TÀI NGUYÊN =================
  const mapImg = new Image();
  let grid = null;                       // lưới nước 270x480 (mỗi ô 4px)
  const MW = 270, MH = 480;
  const maskCv = document.createElement('canvas'); maskCv.width = MW; maskCv.height = MH;
  let waterCells = [];
  let flowCenter = null;
  mapImg.onload = () => { buildMask(); computeTargets(); };
  let mapName = '';
  // bản đồ chọn trong trang quản lý (settings.map); mặc định map.webp
  function loadMap(name) {
    name = /^[\w.-]+\.(webp|png|jpe?g)$/i.test(name || '') ? name : 'map.webp';
    if (name === mapName) return;
    mapName = name;
    mapImg.src = '/assets/' + name;
  }
  loadMap('map.webp');

  // Video nền (không bắt buộc): đặt file public/assets/map.mp4
  let video = null;
  fetch('/assets/map.mp4', { method: 'HEAD' }).then((r) => {
    if (!r.ok) return;
    video = document.createElement('video');
    video.dataset.map = 'map.webp';
    Object.assign(video, { src: '/assets/map.mp4', muted: true, loop: true, playsInline: true, autoplay: true });
    video.play().catch(() => {});
  }).catch(() => {});

  // Nhân vật (không bắt buộc): public/assets/char-1..8 (.png hoặc .webp), quay mặt sang phải.
  // Nền xanh lá sẽ được tự xóa; vị trí chân và đầu cần câu được tự dò.
  const CHAR_BODY_H = 122;              // chiều cao thân (chân -> đỉnh nón) trên màn hình
  // Danh sách ảnh do server tự dò (char-1, char-2, … bao nhiêu cũng được). Thêm ảnh là tự có nhân vật mới.
  const charSlots = [];          // charSlots[số] = sprite đã xử lý
  const charReq = new Set();
  function loadChars(files, nums) {
    (nums || []).forEach((n, i) => {
      const file = files[i];
      if (!file || charReq.has(file)) return;
      charReq.add(file);
      const im = new Image();
      im.onload = () => { try { charSlots[n] = processChar(im); charList = []; } catch (e) { console.warn('char', n, e); } };
      im.src = '/assets/' + file;
    });
  }
  loadChars(['char-1.webp', 'char-2.webp', 'char-3.webp', 'char-4.webp', 'char-5.webp', 'char-6.webp', 'char-7.webp', 'char-8.webp'], [1, 2, 3, 4, 5, 6, 7, 8]);
  let charList = [];
  const charSprites = () => {
    if (!charList.length) charList = charSlots.filter(Boolean);
    return charList;
  };
  // cỡ nhân vật (%) chỉnh trong trang quản lý
  const charScale = () => Math.max(0.5, Math.min(1.5, ((S.settings && S.settings.charScale) || 100) / 100));
  // Xóa nền xanh lá (#00FF00), trả về canvas và khung bao quanh hình
  function chromaKey(im, maxDim) {
    const sc = Math.min(1, maxDim / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.round(im.naturalWidth * sc), h = Math.round(im.naturalHeight * sc);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h), a = d.data;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let i = 0; i < w * h; i++) {
      const r = a[i * 4], g = a[i * 4 + 1], b = a[i * 4 + 2];
      const gd = g - Math.max(r, b);
      // xóa nền xanh, làm mềm viền
      if (g > 170 && gd > 90) a[i * 4 + 3] = 0;
      else if (g > 140 && gd > 35) {
        a[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, (90 - gd) / 55)));
        a[i * 4 + 1] = Math.max(r, b) + 10;
      } else if (gd > 15 && g > 150) a[i * 4 + 1] = Math.max(r, b) + 15; // khử ám xanh
      if (a[i * 4 + 3] > 60) {
        const px = i % w, py = (i / w) | 0;
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (py < minY) minY = py; if (py > maxY) maxY = py;
      }
    }
    x.putImageData(d, 0, 0);
    if (maxX < minX) { minX = 0; minY = 0; maxX = w - 1; maxY = h - 1; }
    return { c, a, w, h, minX, minY, maxX, maxY };
  }
  function cropCanvas(r) {
    const crop = document.createElement('canvas');
    crop.width = r.maxX - r.minX + 1; crop.height = r.maxY - r.minY + 1;
    crop.getContext('2d').drawImage(r.c, -r.minX, -r.minY);
    return crop;
  }
  function processChar(im) {
    const r = chromaKey(im, 420);
    const { a, w, minX, minY, maxX, maxY } = r;
    const op = (px, py) => a[(py * w + px) * 4 + 3] > 60;
    // đầu cần: điểm xa nhất về phía trên-phải
    let tx = maxX, ty = minY, best = -1e9;
    for (let py = minY; py <= maxY; py++) for (let px = minX; px <= maxX; px++) {
      if (op(px, py) && px - py > best) { best = px - py; tx = px; ty = py; }
    }
    // chân: trung bình các điểm ở hàng dưới cùng
    let sx = 0, n = 0;
    for (let py = maxY - 8; py <= maxY; py++) for (let px = minX; px <= maxX; px++) if (op(px, py)) { sx += px; n++; }
    const fx = n ? sx / n : (minX + maxX) / 2;
    // đỉnh đầu/nón: điểm cao nhất ở phần thân (không tính cây cần)
    const limit = fx + 0.35 * (tx - fx);
    let top = maxY;
    for (let py = minY; py <= maxY && top === maxY; py++) for (let px = minX; px <= limit; px++) if (op(px, py)) { top = py; break; }
    const rod = extractRod(r, fx, tx, ty);
    const crop = cropCanvas(r);
    const k = CHAR_BODY_H / Math.max(40, maxY - top);
    return {
      cv: crop, k0: k, get k() { return this.k0 * charScale(); }, fx: fx - minX, fy: maxY - minY, tx: tx - minX, ty: ty - minY, top: top - minY,
      rod: rod && { ...rod, cx: rod.cx - minX, cy: rod.cy - minY },
    };
  }
  // Tìm cây cần trong ảnh (phần phía trên tay), xóa nó đi để vẽ lại bằng code cho uốn cong được
  function extractRod(r, fx, tx, ty) {
    const { a, w, minY, maxX, maxY } = r;
    const thrX = Math.round(fx + 0.6 * (tx - fx));
    const pts = [];
    for (let py = minY; py <= maxY; py++) for (let px = thrX; px <= maxX; px++) {
      if (a[(py * w + px) * 4 + 3] > 60) pts.push(px, py);
    }
    const n = pts.length / 2;
    if (n < 25) return null;
    let mx = 0, my = 0;
    for (let i = 0; i < pts.length; i += 2) { mx += pts[i]; my += pts[i + 1]; }
    mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < pts.length; i += 2) { const dx = pts[i] - mx, dy = pts[i + 1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    let ux = Math.cos(ang), uy = Math.sin(ang);
    if ((tx - mx) * ux + (ty - my) * uy < 0) { ux = -ux; uy = -uy; }
    let smin = 1e9, smax = -1e9, dsum = 0;
    for (let i = 0; i < pts.length; i += 2) {
      const dx = pts[i] - mx, dy = pts[i + 1] - my;
      const s = dx * ux + dy * uy;
      smin = Math.min(smin, s); smax = Math.max(smax, s);
      dsum += Math.abs(-dx * uy + dy * ux);
    }
    const half = Math.max(2, Math.min(9, (dsum / n) * 1.9));
    // xóa phần cần, lấy màu trung bình
    let cr = 0, cg = 0, cb = 0, cn = 0;
    const x0 = Math.max(0, thrX - 12);
    for (let py = minY; py <= maxY; py++) for (let px = x0; px <= maxX; px++) {
      const i = (py * w + px) * 4;
      if (a[i + 3] < 20) continue;
      const dx = px - mx, dy = py - my;
      const s = dx * ux + dy * uy;
      if (s < smin - 2) continue;
      if (Math.abs(-dx * uy + dy * ux) > half + 1.5) continue;
      if (a[i] + a[i + 1] + a[i + 2] > 150) { cr += a[i]; cg += a[i + 1]; cb += a[i + 2]; cn++; }
      a[i + 3] = 0;
    }
    const ctx2 = r.c.getContext('2d');
    const img = ctx2.getImageData(0, 0, w, r.h);
    img.data.set(a);
    ctx2.putImageData(img, 0, 0);
    return {
      cx: mx + ux * smin, cy: my + uy * smin, ux, uy, len: smax - smin, width: half * 2,
      color: cn ? `rgb(${Math.round(cr / cn)},${Math.round(cg / cn)},${Math.round(cb / cn)})` : '#b08a52',
    };
  }
  function spriteFor(p) {
    if (p.skin && charSlots[p.skin]) return charSlots[p.skin];   // người chơi tự chọn (gõ "nhân vật 3")
    const list = charSprites();
    return list.length ? list[hash(p.name) % list.length] : null;
  }
  // Vị trí đầu cần (so với chân) khi dùng ảnh nhân vật, có xoay khi đang kéo
  function spriteTip(sp, face, x, y, ang) {
    const dx = (sp.tx - sp.fx) * sp.k, dy = (sp.ty - sp.fy) * sp.k;
    const c = Math.cos(ang), s = Math.sin(ang);
    return { x: x + face * (dx * c - dy * s), y: y + (dx * s + dy * c) };
  }

  // Cá (không bắt buộc): public/assets/<tên file>.png, cá quay mặt sang phải
  const FISH_FILES = {
    'Chiếc dép tổ ong': 'junk-dep', 'Lon nước ngọt': 'junk-lon', 'Cá rô': 'fish-ro', 'Cá diếc': 'fish-diec',
    'Cá chép': 'fish-chep', 'Cá rô phi': 'fish-rophi', 'Cá trê': 'fish-tre', 'Cá lóc': 'fish-loc', 'Cá basa': 'fish-basa',
    'Cá hồi': 'fish-hoi', 'Cá chình': 'fish-chinh', 'Cá tầm': 'fish-tam', 'Cá ngừ đại dương': 'fish-ngu',
    'Cá mập con': 'fish-map', 'Cá rồng vàng': 'fish-rong', 'Thủy quái hồ sâu': 'fish-quai',
    'Cá hô': 'fish-ho', 'Cá đuối sông': 'fish-duoi', 'Cá tra dầu': 'fish-tradau', 'Cá sủ vàng': 'fish-suvang',
  };
  // Ảnh cá nào vẽ quay đầu sang trái thì ghi vào đây để tự lật
  const FISH_FLIP = new Set(['fish-duoi']);
  // Cá bơi trang trí dưới sông (cá thường)
  const SWIM_FISH = ['Cá rô', 'Cá diếc', 'Cá chép', 'Cá rô phi', 'Cá lóc', 'Cá basa', 'Cá trê', 'Cá hồi'];
  const fishSprites = {};
  for (const [name, file] of Object.entries(FISH_FILES)) {
    const im = new Image();
    im.onload = () => {
      try {
        let cv = cropCanvas(chromaKey(im, 360));
        if (FISH_FLIP.has(file)) {   // ảnh quay đầu sang trái thì lật lại cho quay phải
          const f = document.createElement('canvas'); f.width = cv.width; f.height = cv.height;
          const fc = f.getContext('2d'); fc.translate(cv.width, 0); fc.scale(-1, 1); fc.drawImage(cv, 0, 0);
          cv = f;
        }
        fishSprites[name] = cv;
      } catch (e) { console.warn('fish', file, e); }
    };
    im.onerror = () => { if (!im.dataset.webp) { im.dataset.webp = 1; im.src = `/assets/${file}.webp`; } };
    im.src = `/assets/${file}.png`;
  }

  // ================= VÙNG NƯỚC =================
  function buildMask() {
    const c = document.createElement('canvas'); c.width = MW; c.height = MH;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(mapImg, 0, 0, MW, MH);
    const d = x.getImageData(0, 0, MW, MH).data;
    let g = new Uint8Array(MW * MH);
    for (let i = 0; i < MW * MH; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
      const bright = r > 215 && gg > 215 && b > 215; // đốm lấp lánh trên nước
      g[i] = (b - r > 16 && b >= gg - 10 && b > 100) || bright ? 1 : 0;
    }
    // Làm mịn: lấy đa số trong ô 5x5
    for (let pass = 0; pass < 3; pass++) {
      const n = new Uint8Array(MW * MH);
      for (let y = 0; y < MH; y++) for (let xx = 0; xx < MW; xx++) {
        let s = 0, t = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const yy = y + dy, xq = xx + dx;
          if (yy < 0 || yy >= MH || xq < 0 || xq >= MW) continue;
          s += g[yy * MW + xq]; t++;
        }
        n[y * MW + xx] = s * 2 > t ? 1 : 0;
      }
      g = n;
    }
    grid = g;
    const mctx = maskCv.getContext('2d');
    const md = mctx.createImageData(MW, MH);
    waterCells = [];
    for (let i = 0; i < MW * MH; i++) {
      md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = 255;
      md.data[i * 4 + 3] = g[i] * 255;
      if (g[i]) waterCells.push(i);
    }
    mctx.putImageData(md, 0, 0);
    // Tâm dòng sông theo từng hàng (dùng để tính hướng nước chảy)
    flowCenter = new Float32Array(MH);
    let last = MW / 2;
    for (let y = 0; y < MH; y++) {
      let best = 0, bestMid = last, run = 0, start = 0;
      for (let xx = 0; xx <= MW; xx++) {
        const w = xx < MW && g[y * MW + xx];
        if (w) { if (!run) start = xx; run++; }
        else if (run) { if (run > best) { best = run; bestMid = (start + xx) / 2; } run = 0; }
      }
      flowCenter[y] = best > 20 ? bestMid : last;
      last = flowCenter[y];
    }
    const sm = new Float32Array(MH);
    for (let y = 0; y < MH; y++) {
      let s = 0, t = 0;
      for (let k = -12; k <= 12; k++) { const yy = y + k; if (yy >= 0 && yy < MH) { s += flowCenter[yy]; t++; } }
      sm[y] = s / t;
    }
    flowCenter = sm;
    seedWater();
  }
  // ===== BẢN ĐỒ RỘNG GẤP ĐÔI (không cần ảnh mới) =====
  // Nửa phải = bản đồ lật gương ghép vào mép phải, nên chỗ nối liền mạch. Camera lia qua lại giữa 2 nửa.
  const isWide = () => !!(S.settings && S.settings.mapWide);
  const worldW = () => (isWide() ? W * 2 : W);
  // độ lệch để các lớp trang trí (lá bay, mưa, mây, đom đóm) luôn phủ phần đang nhìn
  function viewOff() { return isWide() ? Math.max(0, Math.min(W, cam.x - W / 2)) : 0; }
  // điểm nước (tính trên nửa trái) -> chuyển sang nửa camera đang nhìn
  function inView(p) { return isWide() && cam.x > W ? { ...p, x: 2 * W - p.x } : p; }
  // giữ khung chữ trong phần màn hình đang nhìn
  function clampView(x, w) {
    const vl = cam.x - W / (2 * cam.z), vr = cam.x + W / (2 * cam.z);
    return Math.max(vl + 8, Math.min(vr - w - 8, x));
  }
  function drawMirrored(img) {
    if (!isWide()) return;
    ctx.save(); ctx.translate(2 * W, 0); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, W, H); ctx.restore();
  }
  function isWater(x, y) {
    if (!grid) return false;
    if (x >= W && isWide()) x = 2 * W - x;
    const gx = Math.floor(x / 4), gy = Math.floor(y / 4);
    if (gx < 0 || gy < 0 || gx >= MW || gy >= MH) return false;
    return grid[gy * MW + gx] === 1;
  }
  function depth(x, y) {
    let n = 0;
    for (const r of [18, 36, 54]) for (let a = 0; a < 8; a++) {
      if (isWater(x + Math.cos(a * Math.PI / 4) * r, y + Math.sin(a * Math.PI / 4) * r)) n++;
    }
    return n; // 0..24
  }
  function randomWater() {
    if (!waterCells.length) return { x: rand(300, 800), y: rand(300, 1600) };
    const i = waterCells[Math.floor(Math.random() * waterCells.length)];
    return { x: (i % MW) * 4 + rand(0, 4), y: Math.floor(i / MW) * 4 + rand(0, 4) };
  }
  function flowAt(y) {
    if (!flowCenter) return { x: 0, y: 1 };
    const gy = Math.max(6, Math.min(MH - 7, Math.floor(y / 4)));
    const dx = (flowCenter[gy + 6] - flowCenter[gy - 6]) * 4;
    const dy = 48;
    const l = Math.hypot(dx, dy);
    return { x: dx / l, y: dy / l };
  }

  // Điểm thả phao cho từng chỗ đứng: hướng ra chỗ nước sâu gần nhất
  let targets = [];
  let spotsKey = '';
  function computeTargets() {
    targets = (S.settings.spots || []).map((sp) => {
      if (!grid) return { x: sp.x + 150, y: sp.y + 20 };
      let best = null, bs = -1e9;
      for (let a = 0; a < 360; a += 6) {
        const rad = a * Math.PI / 180;
        for (let d = 110; d <= 300; d += 15) {
          const x = sp.x + Math.cos(rad) * d, y = sp.y + Math.sin(rad) * d * 0.85;
          if (!isWater(x, y)) continue;
          const s = depth(x, y) - Math.abs(d - 190) * 0.03 - (Math.sin(rad) < -0.6 ? 4 : 0);
          if (s > bs) { bs = s; best = { x, y }; }
        }
      }
      return best || { x: sp.x + 150, y: sp.y };
    });
  }
  function spotOf(slot) { return (S.settings.spots || [])[slot] || { x: 540, y: 960 }; }
  function targetOf(slot) { return targets[slot] || { x: spotOf(slot).x + 150, y: spotOf(slot).y }; }

  // ================= SOCKET =================
  const socket = io();
  socket.on('state', (s) => {
    S = s; skew = Date.now() - s.now;
    if (s.assets && s.assets.charFiles) loadChars(s.assets.charFiles, s.assets.chars);
    loadMap(s.settings && s.settings.map);
    const k = JSON.stringify(s.settings.spots || []);
    if (k !== spotsKey) { spotsKey = k; computeTargets(); }
    sync();
  });
  socket.on('fx', onFx);

  // ================= GIỌNG ĐỌC =================
  // Chỉ cửa sổ game chính được đọc (khung xem trước trong trang quản lý thì im lặng)
  // Phát âm thanh (nhạc + giọng đọc từ server) ở cửa sổ game chính hoặc trong nguồn "Liên kết" của LIVE Studio
  const CAN_SPEAK = window.self === window.top && !/[?&](mute|fish|debug)/.test(location.search);
  // Giọng có sẵn của trình duyệt: có thể không có (vd trình duyệt bên trong LIVE Studio)
  const HAS_SYNTH = 'speechSynthesis' in window;
  const tts = { q: [], speaking: false, guard: null, current: '' };
  // Server chọn 1 nơi duy nhất phát tiếng; nơi khác im lặng
  let audioLeader = true;
  if (CAN_SPEAK) {
    const reg = () => socket.emit('audioClient', { studio: STUDIO, voices: viVoices().map((v) => v.name) });
    socket.on('connect', reg);
    if (socket.connected) reg();
    socket.on('audioLeader', (l) => {
      audioLeader = !!l && l.id === socket.id;
      if (!audioLeader) { tts.q.length = 0; if (HAS_SYNTH) speechSynthesis.cancel(); }
    });
  }
  function viVoices() {
    return CAN_SPEAK && HAS_SYNTH ? speechSynthesis.getVoices().filter((v) => /^vi/i.test(v.lang) || /vietnam/i.test(v.name)) : [];
  }
  function reportVoices() {
    if (!CAN_SPEAK || !HAS_SYNTH) return;
    socket.emit('voices', viVoices().map((v) => ({ name: v.name, lang: v.lang })));
  }
  if (CAN_SPEAK && HAS_SYNTH) {
    speechSynthesis.onvoiceschanged = reportVoices;
    socket.on('connect', reportVoices);
    setTimeout(reportVoices, 1500);
  }
  function pickVoice() {
    const list = viVoices();
    const want = (S.settings.tts || {}).voice;
    return list.find((v) => v.name === want)
      || list.find((v) => /Ho(a|à)i ?My/i.test(v.name))
      || list.find((v) => /^Google/i.test(v.name))
      || list.find((v) => /Online|Natural/i.test(v.name))
      || list[0] || null;
  }
  function unlocked() { return !navigator.userActivation || navigator.userActivation.hasBeenActive; }
  // Nhạc nền: chỉ phát ở cửa sổ game chính
  const MUSIC = CAN_SPEAK && window.AoMusic ? window.AoMusic : null;
  if (MUSIC) MUSIC.init();
  let musicTick = 0;
  function updateMusic(now) {
    if (!MUSIC || now - musicTick < 250) return;
    musicTick = now;
    const mcfg = audioLeader ? S.settings.music : { ...(S.settings.music || {}), enabled: false, ambience: false };
    MUSIC.update(mcfg, { rain: Date.now() - skew < S.rainUntil, tug: (S.tugs || []).length > 0, storm: (S.tugs || []).length > 0 && (S.settings.fx || {}).storm !== false });
    MUSIC.duck(!!tts.speaking);   // giọng đọc đang nói thì nhạc nhỏ lại
  }

  socket.on('say', (m) => {
    const cfg = S.settings.tts || {};
    if (!CAN_SPEAK || !audioLeader || !cfg.enabled || !m || !m.text) return;
    // hàng chờ tối đa 6 câu: đầy thì bỏ câu kém quan trọng nhất
    tts.q.push(m);
    if (tts.q.length > 6) {
      let lo = 0;
      tts.q.forEach((x, i) => { if (x.prio < tts.q[lo].prio) lo = i; });
      tts.q.splice(lo, 1);
    }
    speakNext();
  });
  function speakNext() {
    if (tts.speaking || tts.blocked || !tts.q.length) return;
    const m = tts.q.shift();
    const cfg = S.settings.tts || {};
    if (m.url) { playAudio(m, cfg); return; }
    speakBrowser(m, cfg);
  }
  // Phát file mp3 giọng đọc do server tạo (giọng nữ HoaiMy / chị Google)
  function playAudio(m, cfg) {
    const a = new Audio(m.url);
    a.volume = cfg.volume == null ? 1 : cfg.volume;
    if (m.engine === 'google') {
      // Google không chỉnh tốc độ được, chỉnh khi phát. Bỏ "giữ nguyên độ cao" thì tăng tốc giọng sẽ cao, trong hơn
      a.preservesPitch = cfg.keepPitch !== false;
      a.playbackRate = cfg.rate || 1;
    }
    const t0 = performance.now();
    const done = () => {
      clearTimeout(tts.guard); tts.speaking = false; tts.current = ''; setTimeout(speakNext, 200);
      socket.emit('ttsPlayed', { ok: true, voice: ({ google: 'chị Google', 'win-an': 'An (Windows)', eleven: 'Adam (ElevenLabs)', 'edge-hoaimy': 'HoaiMy (server)', 'edge-namminh': 'NamMinh (server)' })[m.engine] || m.engine, ms: performance.now() - t0, text: m.text });
    };
    a.onended = done;
    a.onerror = () => { clearTimeout(tts.guard); tts.speaking = false; speakBrowser(m, cfg); };
    tts.speaking = true; tts.current = m.text;
    tts.guard = setTimeout(done, 20000);
    a.play().catch((err) => {
      clearTimeout(tts.guard); tts.speaking = false;
      if (err && err.name === 'NotAllowedError') { tts.blocked = true; tts.q.unshift(m); }  // cần bấm vào màn hình 1 lần
      else speakBrowser(m, cfg);
    });
  }
  function speakBrowser(m, cfg) {
    if (!HAS_SYNTH) { tts.speaking = false; setTimeout(speakNext, 200); return; }   // không có giọng trình duyệt thì bỏ qua
    const u = new SpeechSynthesisUtterance(m.text);
    const v = pickVoice();
    if (v) u.voice = v;
    u.lang = v ? v.lang : 'vi-VN';
    u.rate = cfg.rate || 1;
    u.pitch = cfg.pitch || 1;
    u.volume = cfg.volume == null ? 1 : cfg.volume;
    const t0 = performance.now();
    const done = (ev) => {
      clearTimeout(tts.guard); tts.speaking = false; tts.current = ''; setTimeout(speakNext, 200);
      socket.emit('ttsPlayed', { ok: !(ev && ev.type === 'error'), voice: v ? v.name : '(không có giọng tiếng Việt)', ms: performance.now() - t0, text: m.text });
    };
    u.onend = done; u.onerror = done;
    tts.speaking = true; tts.current = m.text;
    tts.guard = setTimeout(done, 15000 + m.text.length * 120); // phòng khi trình duyệt không báo đọc xong
    speechSynthesis.speak(u);
  }
  addEventListener('pointerdown', () => { if (CAN_SPEAK) { tts.blocked = false; if (HAS_SYNTH) speechSynthesis.resume(); speakNext(); if (MUSIC) MUSIC.resume(); } });
  function drawSpeakHint(now) {
    const cfg = S.settings.tts || {};
    if (STUDIO) {
      // trong LIVE Studio không bấm được: không hiện dòng nhắc, cứ thử bật lại âm thanh định kỳ
      if ((tts.blocked || (MUSIC && MUSIC.blocked())) && now - (drawSpeakHint.lastTry || 0) > 3000) {
        drawSpeakHint.lastTry = now; tts.blocked = false; speakNext(); if (MUSIC) MUSIC.resume();
      }
      return;
    }
    if (!CAN_SPEAK || (!cfg.enabled && !(MUSIC && MUSIC.blocked()))) return;
    if (tts.blocked || (cfg.engine === 'browser' && !unlocked()) || (MUSIC && MUSIC.blocked())) {
      const a = 0.75 + Math.sin(now / 300) * 0.25;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(200,30,60,.92)'; rr(W / 2 - 330, 196, 660, 50, 25); ctx.fill();
      text('🔊 Bấm vào màn hình này 1 lần để bật giọng đọc & nhạc', W / 2, 222, 24, '#fff', 'center', 800);
      ctx.restore();
    } else if (tts.speaking) {
      const k = 1 + Math.sin(now / 120) * 0.12;
      ctx.save(); ctx.translate(W - 46, 112); ctx.scale(k, k);
      text('🔊', 0, 0, 34, '#fff', 'center', 700, 'rgba(0,0,0,.5)', 4);
      ctx.restore();
    }
  }

  function sync() {
    const now = performance.now();
    const ids = new Set();
    for (const p of S.players) {
      ids.add(p.id);
      let e = ents.get(p.id);
      if (!e) { e = { id: p.id, born: now, castAt: -9999, biteAt: -9999, bubble: null, leaving: 0, nextRipple: 0 }; ents.set(p.id, e); }
      e.p = p; e.leaving = 0;
    }
    for (const e of ents.values()) if (!ids.has(e.id) && !e.leaving) e.leaving = now;
  }

  function onFx(e) {
    const now = performance.now();
    const ent = ents.get(e.id);
    switch (e.type) {
      case 'join': {
        const cc = S.settings.cam || {};
        if (!e.isBot && cc.join !== false && !camQ.some((q) => q.id === e.id) && !(camCur && camCur.id === e.id)) {
          camQ.push({ id: e.id, t0: now, kind: 'join', z: cc.joinZoom || 1.8, ms: (cc.joinSec || 4) * 1000 });
          if (camQ.length > 4) camQ.shift();   // vào ồ ạt thì chỉ giữ 4 người mới nhất
        }
        break;
      }
      case 'bigwin': onBigWin(e); break;
      case 'jackpot': onJackpot(e); break;
      case 'cast': if (ent) ent.castAt = now; break;
      case 'bite':
        if (ent) {
          ent.biteAt = now;
          ent.fight = { t0: now, dur: e.dur || 2000, rarity: e.rarity || 'common', size: e.size || 40, color: e.color || '#fff', name: e.fishName, tug: !!e.tug, seed: Math.random() * 10 };
          const b = bobberPos(ent, now);
          ripples.push({ x: b.x, y: b.y, t0: now, big: true });
          splash(b.x, b.y, 8 + Math.round(fightPow(ent) / 8));
        }
        break;
      case 'catch': onCatch(e, ent, now); break;
      case 'chat': if (ent) ent.bubble = { text: e.text, until: now + 4500 }; break;
      case 'notice':
        toasts.push({ text: e.text, kind: e.kind, t0: now });
        if (toasts.length > 3) toasts.shift();
        pushFeed(({ gift: '🎁 ', follow: '➕ ', share: '🔁 ', rod: '🎣 ' }[e.kind] || '📣 ') + e.text, e.kind === 'gift' ? '#ffd166' : e.kind === 'rod' ? '#ffb3f0' : '#9be7ff');
        break;
      case 'rain': banners.push({ kind: 'rain', t0: 0 }); break;
      case 'snap':
        if (ent) {
          const from = ent.lastBob && now - ent.lastBob.at < 500 ? { x: ent.lastBob.x, y: ent.lastBob.y } : bobberPos(ent, now);
          const sp = spotOf(ent.p.slot);
          ent.fight = null;
          ent.snap = { t0: now, x: from.x, y: from.y, dir: Math.atan2(from.y - sp.y, from.x - sp.x), fish: e.fish || {} };
          splash(from.x, from.y, 18);
          ripples.push({ x: from.x, y: from.y, t0: now, big: true });
          popups.push({ x: sp.x - 60, y: sp.y - 150, text: 'ĐỨT DÂY! 💔', color: '#ff5470', t0: now, big: true });
        }
        pushFeed(`💔 ${e.name} đứt dây, ${(e.fish && e.fish.name) || 'cá'} thoát mất!`, '#ff8fa3');
        break;
      case 'info':
        if (ent) ent.info = { t0: now, title: e.title, lines: e.lines || [], color: e.color || '#ffd84d' };
        break;
      case 'showSpots':
        spotsShownUntil = now + 8000;
        break;
      case 'bigfish':
        banners.push({ kind: 'big', name: e.name, label: e.rarityLabel, color: e.color, t0: 0 });
        break;
      case 'pull':
      case 'sabotage': {
        const actor = ents.get(e.id);
        const tgt = ents.get(e.target);
        const at = actor && actor.cur ? actor.cur : tgt && tgt.cur ? tgt.cur : null;
        if (at) hearts.push({ x: at.x + rand(-20, 20), y: at.y - rand(60, 100), vx: rand(-20, 20), t0: now, s: 30, icon: e.type === 'pull' ? '💪' : '😈' });
        if (e.type === 'sabotage' && tgt && tgt.lastBob) {
          ripples.push({ x: tgt.lastBob.x, y: tgt.lastBob.y, t0: now, big: true });
          splash(tgt.lastBob.x, tgt.lastBob.y, 6);
        }
        break;
      }
      case 'tugEnd':
        if (e.success) { storm.rainbow = 1; fireworks(7); }
        if (ent && e.success) {
          const c = ent.cur || spotOf(ent.p.slot);
          popups.push({ x: c.x - 60, y: c.y - 190, text: `KÉO THÀNH CÔNG! 💪${e.helpers || ''}`, color: '#7ae582', t0: now });
        }
        break;
      case 'likes':
        if (ent) {
          const sp = spotOf(ent.p.slot);
          for (let i = 0; i < Math.min(6, e.count || 1); i++) {
            hearts.push({ x: sp.x + rand(-25, 25), y: sp.y - rand(40, 90), vx: rand(-25, 25), t0: now + i * 90, s: rand(16, 26) });
          }
          if (hearts.length > 120) hearts.splice(0, hearts.length - 120);
        }
        break;
      case 'baitup':
        if (ent && S.baits && S.baits[e.tier]) {
          const b = S.baits[e.tier];
          ent.baitFx = { t0: now, color: b.color, text: `+${b.icon} ${b.name} ${e.minutes} phút` };
        }
        break;
      case 'skin':
        if (ent) ent.rodFx = { t0: now, color: '#7fffd4', text: '✨ NHÂN VẬT MỚI!' };
        break;
      case 'rodup':
        if (ent) ent.rodFx = { t0: now, color: AURA_COLOR[e.level] || e.color, text: '⚡ ĐỘT PHÁ!', lv: e.level };
        breaks.push({ t0: now, name: e.name, rod: e.rod, tier: e.tier || '', lv: e.level, color: AURA_COLOR[e.level] || e.color });
        if (breaks.length > 3) breaks.shift();
        fireworks(3);
        break;
    }
  }
  function pushFeed(text, color) {
    feed.push({ text, color, t0: performance.now() });
    if (feed.length > 3) feed.shift();
  }
  function onCatch(e, ent, now) {
    const f = e.fish;
    pushFeed(`🎣 ${e.name}: ${f.name} ${f.weight}kg +${f.points}`, f.color);
    if (ent) {
      const from = ent.lastBob && now - ent.lastBob.at < 400 ? { x: ent.lastBob.x, y: ent.lastBob.y } : bobberPos(ent, now);
      ent.fight = null;
      ripples.push({ x: from.x, y: from.y, t0: now, big: true });
      splash(from.x, from.y, RARE_BANNER[f.rarity] ? 26 : 12);
      flyers.push({ fish: f, from, t0: now, ent, big: !!RARE_BANNER[f.rarity] });
      const sp = spotOf(ent.p.slot);
      popups.push({ x: sp.x, y: sp.y - 120, text: '+' + f.points, color: f.color, t0: now + 800 });
    }
    if (!f.win) {
      if (RARE_BANNER[f.rarity]) banners.push({ kind: 'catch', name: e.name, fish: f, t0: 0 });
      if (f.rarity === 'legendary') fireworks(8); else if (f.rarity === 'epic') fireworks(4);
    }
  }
  function splash(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
      const v = rand(120, 320);
      drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: performance.now(), life: rand(500, 900) });
    }
  }

  // ================= VỊ TRÍ CẦN, PHAO =================
  function faceOf(slot) { return targetOf(slot).x >= spotOf(slot).x ? 1 : -1; }
  // Sức giằng của cá theo độ hiếm (ảnh hưởng độ ngả người, độ chạy của phao, cỡ bóng cá)
  const FIGHT_POW = { junk: 8, common: 22, uncommon: 32, rare: 48, epic: 70, legendary: 95 };
  // Tiến độ kéo cá 0..1, hoặc -1 nếu không đang kéo
  function fightK(ent, now) {
    if (!ent.p || ent.p.state !== 'reeling' || !ent.fight) return -1;
    return Math.min(1, Math.max(0, (now - ent.fight.t0) / ent.fight.dur));
  }
  function fightPow(ent) { return ent.fight ? FIGHT_POW[ent.fight.rarity] || 22 : 22; }

  function tugOf(id) { return (S.tugs || []).find((t) => t.id === id); }
  // Hướng mặt: người phụ kéo quay cùng hướng với người đang câu
  function faceOfEnt(e) {
    if (e.p.helping) {
      const t = [...ents.values()].find((o) => o.p && o.p.id === e.p.helping);
      if (t) return faceOf(t.p.slot);
    }
    return faceOf(e.p.slot);
  }

  // Độ cong của cần: 0 = thẳng, ~1 = cong gập. Âm = bật ngược (khi quăng / đứt dây)
  function rodBend(ent, now) {
    if (ent.snap && now - ent.snap.t0 < 600) return -0.35 * (1 - (now - ent.snap.t0) / 600);
    if (ent.p.helping) return 0.15 + Math.sin(now / 150) * 0.05;
    const tg = tugOf(ent.p.id);
    if (tg && ent.p.state === 'reeling') return 0.55 + (100 - tg.meter) / 220 + Math.sin(now / 45) * 0.07;
    const k = fightK(ent, now);
    if (k >= 0) return 0.22 + fightPow(ent) / 230 + Math.sin(now / 40) * 0.06;
    const c = now - ent.castAt;
    if (c >= 0 && c < 450) return -0.25 * Math.sin((c / 450) * Math.PI);
    if (ent.p.state === 'waiting') return 0.09 + Math.sin(now / 700 + ent.p.slot) * 0.02;
    return 0.04;
  }
  // Hình dáng cây cần (khi dùng ảnh nhân vật): gốc ở tay, uốn cong về phía dây câu
  function rodGeom(ent, now) {
    const spr = spriteFor(ent.p);
    if (!spr || !spr.rod) return null;
    const p0 = ent.cur || spotOf(ent.p.slot);
    const pos = { x: p0.x, y: p0.y + (ent.hop || 0) };
    const face = faceOfEnt(ent);
    const ang = rodAngle(ent, now);
    const c = Math.cos(ang), s = Math.sin(ang), k = spr.k;
    const toW = (lx, ly) => ({ x: pos.x + face * k * (lx * c - ly * s), y: pos.y + k * (lx * s + ly * c) });
    const r = spr.rod;
    const base = toW(r.cx - spr.fx, r.cy - spr.fy);
    const p2 = toW(r.cx + r.ux * 10 - spr.fx, r.cy + r.uy * 10 - spr.fy);
    let ux = p2.x - base.x, uy = p2.y - base.y;
    const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    const L = r.len * k;
    // cong về phía mặt nước (phía phao)
    const t = targetOf(ent.p.slot);
    const side = Math.sign(ux * (t.y - base.y) - uy * (t.x - base.x)) || 1;
    const b = rodBend(ent, now) * side;
    const bc = Math.cos(b * 0.95), bs = Math.sin(b * 0.95);
    const vx = ux * bc - uy * bs, vy = ux * bs + uy * bc;
    const shrink = 1 - Math.abs(b) * 0.08;
    const tip = { x: base.x + vx * L * shrink, y: base.y + vy * L * shrink };
    const ctrl = { x: base.x + ux * L * 0.55, y: base.y + uy * L * 0.55 };
    return { base, ctrl, tip, width: Math.max(2.5, r.width * k), color: r.color };
  }
  function drawRod(g, lv, now) {
    // chia đôi đường cong để vẽ cần thon dần về phía đầu
    const lerp = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    const a1 = lerp(g.base, g.ctrl, 0.5), a2 = lerp(g.ctrl, g.tip, 0.5), m = lerp(a1, a2, 0.5);
    ctx.lineCap = 'round';
    for (const [wMul, col] of [[1, '#3a2614'], [0, g.color]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = g.width + (wMul ? 2.4 : 0);
      ctx.beginPath(); ctx.moveTo(g.base.x, g.base.y); ctx.quadraticCurveTo(a1.x, a1.y, m.x, m.y); ctx.stroke();
      ctx.lineWidth = g.width * 0.62 + (wMul ? 2.2 : 0);
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.quadraticCurveTo(a2.x, a2.y, g.tip.x, g.tip.y); ctx.stroke();
    }
    // đốt tre
    ctx.fillStyle = 'rgba(60,38,20,.6)';
    for (const t of [0.3, 0.6]) {
      const p = lerp(lerp(g.base, g.ctrl, t), lerp(g.ctrl, g.tip, t), t);
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, g.width * 0.32), 0, Math.PI * 2); ctx.fill();
    }
    if (lv > 0 && !(S.settings.fx && S.settings.fx.aura === false)) drawRodSpirit(g, lv, now || performance.now(), lerp);
  }
  // Cần có phẩm cấp: thân cần phát linh quang theo nguyên tố, ký tự chạy dọc thân, tua ngọc ở cán, đầu cần có linh châu
  // Phao phát sáng theo mồi đang dùng: mồi càng cao phẩm, vòng linh khí trên mặt nước càng lớn
  // Banner ĐỘT PHÁ giữa màn hình khi lên cần (lần lượt từng người)
  const breaks = [];
  function drawBreak(now) {
    const b = breaks[0];
    if (!b) return;
    if (!b.start) b.start = now;
    const age = now - b.start, DUR = 3200;
    if (age > DUR) { breaks.shift(); return; }
    const a = Math.min(1, age / 250, (DUR - age) / 400);
    const pop = 1 + Math.max(0, 1 - age / 300) * 0.4;
    const cy = 760, col = b.lv >= 5 ? `hsl(${(now / 5) % 360},100%,65%)` : b.color;
    ctx.save(); ctx.globalAlpha = a;
    // dải sáng ngang
    const g = ctx.createLinearGradient(0, cy - 150, 0, cy + 150);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(10,8,30,.78)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, cy - 150, W, 300);
    // tia sáng xoay sau chữ
    ctx.save(); ctx.translate(W / 2, cy - 30); ctx.rotate(now / 1500);
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.fillStyle = colA(b.color, 0.18); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -360); ctx.lineTo(30, -360); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.translate(W / 2, cy); ctx.scale(pop, pop);
    ctx.shadowColor = col; ctx.shadowBlur = 30;
    text('⚡ ĐỘT PHÁ ⚡', 0, -70, 78, col, 'center', 900, '#1a0f00', 10);
    ctx.shadowBlur = 0;
    text(clip(b.name, 18), 0, 0, 42, '#fff', 'center', 900, '#1a0f00', 8);
    text(`Nhận ${b.rod}`, 0, 52, 40, col, 'center', 900, '#1a0f00', 8);
    if (b.tier) text(`【 ${b.tier} 】`, 0, 100, 30, '#ffe9a8', 'center', 900, '#1a0f00', 6);
    ctx.restore();
  }
  function drawBaitGlow(p, bob, now) {
    const tier = p.baitTier || 0;
    if (!tier || (S.settings.fx && S.settings.fx.aura === false)) return;
    const b = (S.baits || [])[tier]; if (!b) return;
    const col = b.color || '#fff', t = now / 1000;
    ctx.save();
    // vòng sóng linh khí lan ra
    const rings = tier >= 4 ? 3 : tier >= 2 ? 2 : 1;
    for (let i = 0; i < rings; i++) {
      const k = (t * 0.7 + i / rings) % 1;
      ctx.strokeStyle = colA(col, (1 - k) * 0.9); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(bob.x, bob.y + 2, 8 + k * (14 + tier * 6), (8 + k * (14 + tier * 6)) * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // quầng sáng quanh phao
    const R = 10 + tier * 3;
    const g = ctx.createRadialGradient(bob.x, bob.y, 0, bob.x, bob.y, R);
    g.addColorStop(0, colA(col, 0.85)); g.addColorStop(1, colA(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bob.x, bob.y, R, 0, Math.PI * 2); ctx.fill();
    // hạt linh khí bay lên (từ Hắc Ma Đan trở lên)
    if (tier >= 4) for (let i = 0; i < 4; i++) {
      const k = (t * 0.8 + i / 4) % 1;
      ctx.fillStyle = colA(col, 1 - k);
      ctx.beginPath(); ctx.arc(bob.x + Math.sin(i * 2.4 + t * 3) * 8, bob.y - k * 40, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawRodSpirit(g, lv, now, lerp) {
    const col = AURA_COLOR[lv] || '#fff';
    const pt = (t) => lerp(lerp(g.base, g.ctrl, t), lerp(g.ctrl, g.tip, t), t);
    const t0 = now / 1000;
    const rb = (i) => `hsl(${(now / 6 + i * 40) % 360},100%,62%)`;
    ctx.save();
    // lõi sáng dọc thân cần
    ctx.shadowColor = lv >= 5 ? rb(0) : col; ctx.shadowBlur = 6 + lv * 3;
    ctx.strokeStyle = lv >= 5 ? rb(0) : col; ctx.lineWidth = Math.max(1.5, g.width * 0.45); ctx.lineCap = 'round';
    ctx.globalAlpha *= 0.85;
    ctx.beginPath(); ctx.moveTo(g.base.x, g.base.y); ctx.quadraticCurveTo(g.ctrl.x, g.ctrl.y, g.tip.x, g.tip.y); ctx.stroke();
    ctx.globalAlpha /= 0.85;
    // ký tự / đốm linh khí chạy từ cán lên đầu cần
    if (lv >= 2) {
      const n = lv;
      for (let i = 0; i < n; i++) {
        const t = (t0 * 0.6 + i / n) % 1, p = pt(t);
        ctx.fillStyle = lv >= 5 ? rb(i) : '#fff';
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.6 + lv * 0.35, 0, Math.PI * 2); ctx.fill();
      }
    }
    // điện chớp quanh thân (Lôi)
    if (lv === 2 && Math.sin(t0 * 7) > 0.6) {
      ctx.strokeStyle = '#e6f7ff'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= 6; i++) { const p = pt(0.2 + i * 0.12); const j = (i % 2 ? 1 : -1) * (3 + Math.random() * 4); if (i) ctx.lineTo(p.x + j, p.y + j); else ctx.moveTo(p.x, p.y); }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // tua ngọc treo ở cán
    if (lv >= 2) {
      const b = pt(0.08), sw = Math.sin(t0 * 2.2) * 4;
      ctx.strokeStyle = lv >= 5 ? rb(2) : col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(b.x + sw, b.y + 12, b.x + sw * 1.5, b.y + 22); ctx.stroke();
      ctx.fillStyle = lv >= 5 ? rb(3) : col;
      ctx.beginPath(); ctx.arc(b.x + sw * 1.5, b.y + 25, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(b.x + sw * 1.5 - 3, b.y + 27); ctx.lineTo(b.x + sw * 1.5, b.y + 38); ctx.lineTo(b.x + sw * 1.5 + 3, b.y + 27); ctx.fill();
    }
    // linh châu ở đầu cần (Thiên, Thần)
    if (lv >= 4) {
      const r = lv >= 5 ? 7 : 5.5, p = g.tip;
      const gg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
      gg.addColorStop(0, 'rgba(255,255,255,1)'); gg.addColorStop(0.35, lv >= 5 ? rb(5) : col); gg.addColorStop(1, colA(col, 0));
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function rodTip(ent, now) {
    const sp = spotOf(ent.p.slot);
    const f = faceOf(ent.p.slot);
    const geo = rodGeom(ent, now);
    if (geo) return geo.tip;
    const spr = spriteFor(ent.p);
    if (spr) return spriteTip(spr, f, sp.x, sp.y, rodAngle(ent, now));
    if (fightK(ent, now) >= 0) return { x: sp.x + f * 58, y: sp.y - 70 + Math.sin(now / 35) * (3 + fightPow(ent) / 15) };
    return { x: sp.x + f * 50, y: sp.y - 104 };
  }
  // Góc nghiêng người: giật mạnh lúc cá cắn, ngả sau và rung khi kéo, nghiêng tới khi quăng câu
  function rodAngle(ent, now) {
    // đang chạy sang phụ kéo: ngả người kéo theo nhịp
    if (ent.p.helping) return -0.16 + Math.sin(now / 140 + ent.p.slot) * 0.07;
    // vừa đứt dây: chúi người về sau rồi đứng lại
    if (ent.snap && now - ent.snap.t0 < 700) {
      const s = (now - ent.snap.t0) / 700;
      return -0.32 * Math.sin(Math.min(1, s * 2.2) * Math.PI * 0.5) * (1 - s);
    }
    const k = fightK(ent, now);
    if (k >= 0) {
      const pw = fightPow(ent);
      const since = now - ent.fight.t0;
      const jerk = since < 260 ? -0.28 * Math.sin((since / 260) * Math.PI) : 0;
      const lean = -0.08 - pw * 0.0014;
      const shake = Math.sin(now / 38) * (0.015 + pw * 0.0006) + Math.sin(now / 97) * pw * 0.0004;
      const finalPull = k > 0.85 ? -0.12 * ((k - 0.85) / 0.15) : 0;
      return lean + jerk + shake + finalPull;
    }
    const c = now - ent.castAt;
    if (c >= 0 && c < 450) return -0.18 * Math.sin((c / 450) * Math.PI);
    return Math.sin(now / 900 + ent.p.slot) * 0.012;
  }
  function bobberPos(ent, now) {
    const tip = rodTip(ent, now);
    const t = targetOf(ent.p.slot);
    const rest = { x: t.x + Math.sin(now / 900 + ent.p.slot) * 3, y: t.y + Math.sin(now / 500 + ent.p.slot) * 2 };
    const st = ent.p.state;
    if (st === 'cooldown' || st === 'arrive') return { x: tip.x + 3, y: tip.y + 44, hang: true };
    const k = Math.min(1, (now - ent.castAt) / 600);
    if (k < 1) {
      return { x: tip.x + (rest.x - tip.x) * k, y: tip.y + (rest.y - tip.y) * k - Math.sin(k * Math.PI) * 140 };
    }
    const fk = fightK(ent, now);
    if (fk >= 0) {
      // Cá kéo phao chạy ngoằn ngoèo ra xa, rồi bị kéo dần vào bờ
      const sp = spotOf(ent.p.slot);
      const pw = fightPow(ent);
      const dx = t.x - sp.x, dy = t.y - sp.y, L = Math.hypot(dx, dy) || 1;
      const ax = dx / L, ay = dy / L, px = -ay, py = ax;
      const shore = { x: t.x - ax * L * 0.5, y: t.y - ay * L * 0.5 };
      // cá khủng: vị trí phao theo thanh lực kéo (càng nhiều người kéo cá càng vào gần bờ)
      const tg = tugOf(ent.p.id);
      const ease = tg ? (tg.meter / 100) * 0.85 : fk * fk * (3 - 2 * fk);
      const run = tg ? pw * 0.5 * (1 - tg.meter / 100) : Math.sin(Math.min(1, fk * 1.6) * Math.PI) * pw * 0.9;   // chạy ra xa lúc đầu
      const side = (Math.sin(now / 260 + ent.fight.seed) * 0.75 + Math.sin(now / 113 + ent.fight.seed * 2) * 0.25) * pw * (1 - fk * 0.6);
      let x = t.x + (shore.x - t.x) * ease + ax * run + px * side;
      let y = t.y + (shore.y - t.y) * ease + ay * run + py * side;
      if (!isWater(x, y)) { x = t.x + (shore.x - t.x) * ease; y = t.y + (shore.y - t.y) * ease; }
      x += Math.sin(now / 33) * (1 + pw / 30); y += Math.sin(now / 41) * (1 + pw / 30);
      return { x, y, under: true, fight: true };
    }
    // đang ở trạng thái kéo nhưng cá đã lên/đứt dây (chờ server cập nhật): thu dây về
    if (st === 'reeling') return { x: tip.x + 3, y: tip.y + 44, hang: true };
    return rest;
  }

  // Vẽ con cá đang bơi/giằng dưới nước theo hướng heading (đầu cá hướng về heading).
  // Dùng ảnh cá nếu có, giữ cá luôn "lưng ở trên" (không lộn ngược)
  function drawSwimFish(x, y, size, fish, heading, splashy) {
    const im = fish && fishSprites[fish.name];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    if (Math.cos(heading) < 0) ctx.scale(1, -1);
    if (im) {
      const w = size * 1.35, h = w * im.height / im.width;
      ctx.globalAlpha *= 0.95;
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      // nửa dưới chìm trong nước: phủ một lớp nước mờ
      ctx.globalAlpha *= 0.35;
      ctx.fillStyle = '#5fa8c8';
      ctx.beginPath(); ctx.ellipse(0, h * 0.18, w * 0.52, h * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      drawFish(0, 0, size * 0.9, { ...(fish || {}), body: (fish && fish.body) || '#556' }, 0, 0.9);
    }
    ctx.restore();
    if (splashy) { /* nước tóe đã vẽ ở drawHookedFish */ }
  }

  // Đứt dây: cá lao đi ra xa rồi lặn mất
  function drawEscapingFish(e, now) {
    const s = e.snap, age = now - s.t0;
    if (age > 1400) { e.snap = age > 2000 ? null : e.snap; return; }
    const k = age / 1400;
    const sz = (s.fish.size || 50) * 0.9;
    const dist = 420 * (1 - Math.pow(1 - k, 2));
    const x = s.x + Math.cos(s.dir) * dist, y = s.y + Math.sin(s.dir) * dist;
    const thrash = Math.sin(now / 45) * 0.5;
    ctx.save();
    ctx.globalAlpha *= 1 - k;
    // cá thật lao đi ra xa (đầu cá hướng ra xa người câu)
    drawSwimFish(x, y, sz, s.fish, s.dir + thrash * 0.25, false);
    ctx.restore();
    // đoạn dây đứt bay phất phơ
    if (age < 600) {
      const a = 1 - age / 600;
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(s.x, s.y);
      for (let i = 1; i <= 6; i++) ctx.lineTo(s.x - Math.cos(s.dir) * i * 9 + Math.sin(now / 30 + i) * 6, s.y - Math.sin(s.dir) * i * 9 + Math.cos(now / 30 + i) * 6);
      ctx.stroke();
    }
  }

  // Bóng cá đang giằng dưới nước, đầu cá ngậm lưỡi câu, thân quẫy ra xa phía người câu
  function drawHookedFish(e, bob, now) {
    const f = e.fight, pw = fightPow(e);
    const sp = spotOf(e.p.slot);
    const sz = (f.size || 40) * (0.55 + pw / 260);
    const dir = Math.atan2(bob.y - sp.y, bob.x - sp.x);
    const thrash = Math.sin(now / (70 - pw * 0.25)) * (0.35 + pw / 250);
    // thân cá nằm phía xa lưỡi câu, đầu cá ngậm lưỡi câu (quay về phía người câu)
    const a = dir + thrash * 0.4;
    const cx = bob.x + Math.cos(a) * sz * 0.45, cy = bob.y + Math.sin(a) * sz * 0.45;
    if (RARE_BANNER[f.rarity]) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, sz * 1.1);
      g.addColorStop(0, f.color + '88'); g.addColorStop(1, f.color + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, sz * 1.1, sz * 0.7, a, 0, Math.PI * 2); ctx.fill();
    }
    drawSwimFish(cx, cy, sz, { name: f.name, rarity: f.rarity, body: '#556', size: f.size }, a + Math.PI, true);
    // nước tóe theo nhịp giằng
    if (now > (e.nextSplash || 0)) {
      e.nextSplash = now + rand(140, 380) * (1.2 - pw / 120);
      splash(bob.x + rand(-8, 8), bob.y, 2 + Math.round(pw / 18));
      ripples.push({ x: bob.x, y: bob.y, t0: now, big: pw > 45 });
    }
  }

  // ================= VẼ CƠ BẢN =================
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(str, x, y, size, color, align = 'center', weight = 700, stroke = null, sw = 6) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (stroke) { ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function clip(str, n) { str = String(str || ''); return str.length > n ? str.slice(0, n - 1) + '…' : str; }
  // ===== AURA THEO CẤP CẦN: nhìn là biết cần xịn cỡ nào =====
  // 1 Trúc: vòng sáng xanh · 2 Carbon: + vòng ký tự xoay, tia điện · 3 Bạc: + cột sáng quanh người
  // 4 Vàng: + lửa vàng bốc quanh người · 5 Rồng: + lửa cầu vồng, ngọc rồng bay vòng quanh
  const AURA_ICON = ['', '🌿', '⚡', '❄', '🔥', '🐉'];
  const AURA_COLOR = ['', '#6dff4a', '#2fb0ff', '#7ff0ff', '#ffbf00', '#ff4fd8'];   // màu aura đậm hơn màu dây cho dễ thấy
  const TAU = Math.PI * 2;
  function colA(hex, a) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || '');
    if (!m) return `rgba(255,255,255,${a})`;
    return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${Math.max(0, Math.min(1, a))})`;
  }
  function drawAura(lv, x, y, h, now, seed, color, front) {
    if (!lv || (S.settings.fx && S.settings.fx.aura === false)) return;
    const t = now / 1000, ph = (seed % 1000) / 1000 * TAU;
    const sc = charScale();
    const rx = (30 + lv * 7) * sc, ry = rx * 0.34;
    const rainbow = (i) => `hsla(${(t * 140 + i * 47) % 360},100%,65%,`;
    ctx.save();
    if (!front) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 3 + ph);
      // vệt sáng dưới chân
      ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
      let g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * 1.2);
      g.addColorStop(0, colA(color, 0.8 * pulse)); g.addColorStop(0.6, colA(color, 0.45 * pulse)); g.addColorStop(1, colA(color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx * 1.2, 0, TAU); ctx.fill(); ctx.restore();
      ctx.shadowColor = color; ctx.shadowBlur = 10;
      ctx.lineWidth = 4; ctx.strokeStyle = lv >= 5 ? rainbow(0) + (0.85 * pulse) + ')' : colA(color, 0.85 * pulse);
      ctx.beginPath(); ctx.ellipse(x, y, rx * 0.8, ry * 0.8, 0, 0, TAU); ctx.stroke();
      if (lv >= 2) {   // vòng ký tự xoay
        ctx.setLineDash([6 * sc, 9 * sc]); ctx.lineDashOffset = -t * 40;
        ctx.lineWidth = 3; ctx.strokeStyle = colA(color, 0.95);
        ctx.beginPath(); ctx.ellipse(x, y, rx * 1.08, ry * 1.08, 0, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.shadowBlur = 0;
      if (lv >= 3) {   // cột sáng ôm quanh người
        const cy = y - h * 0.5;
        ctx.save(); ctx.translate(x, cy); ctx.scale(0.55, 1);
        g = ctx.createRadialGradient(0, 0, 4, 0, 0, h * 0.85);
        g.addColorStop(0, colA(color, 0.15)); g.addColorStop(0.55, colA(color, 0.42 + 0.12 * Math.sin(t * 4 + ph))); g.addColorStop(1, colA(color, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, h * 0.85, 0, TAU); ctx.fill(); ctx.restore();
      }
      if (lv >= 4) {   // lửa bốc quanh người
        const N = lv >= 5 ? 14 : 11;
        for (let i = 0; i < N; i++) {
          const a = Math.PI + (i + 0.5) / N * Math.PI;            // nửa trên quanh thân
          const bx = x + Math.cos(a) * rx * 0.85;
          const by = y - h * 0.15 + Math.sin(a) * h * 0.55 * 0.4;
          const fl = (0.6 + 0.4 * Math.sin(t * 9 + i * 1.7 + ph)) * (h * 0.32 + (i % 3) * 6) * sc;
          const w = 9 * sc + (i % 2) * 3;
          const c0 = lv >= 5 ? rainbow(i) + '0.95)' : colA(color, 0.95);
          const c1 = lv >= 5 ? rainbow(i) + '0)' : colA(color, 0);
          const gg = ctx.createLinearGradient(bx, by, bx, by - fl);
          gg.addColorStop(0, c0); gg.addColorStop(1, c1);
          ctx.fillStyle = gg;
          const sway = Math.sin(t * 6 + i) * 5;
          ctx.beginPath(); ctx.moveTo(bx - w, by);
          ctx.quadraticCurveTo(bx - w * 0.6 + sway, by - fl * 0.6, bx + sway * 1.6, by - fl);
          ctx.quadraticCurveTo(bx + w * 0.6 + sway, by - fl * 0.6, bx + w, by);
          ctx.closePath(); ctx.fill();
        }
      }
    }
    // hạt sáng bay lên (phía trước)
    if (front) {
      const n = [0, 5, 7, 9, 12, 16][lv];
      ctx.shadowColor = color; ctx.shadowBlur = 8;
      for (let i = 0; i < n; i++) {
        const k = (t * (0.35 + lv * 0.05) + i / n + seed * 0.0007) % 1;
        const px = x + Math.sin(i * 12.9 + ph) * rx * 0.9 + Math.sin(t * 2 + i) * 4;
        const py = y - k * (h + 30 * sc);
        const al = Math.sin(k * Math.PI);
        const s = (3 + lv * 0.7) * sc;
        ctx.fillStyle = lv >= 5 ? rainbow(i) + al + ')' : colA(color, al);
        if (lv >= 3) {   // hình kim cương lấp lánh
          ctx.beginPath(); ctx.moveTo(px, py - s * 1.8); ctx.lineTo(px + s, py); ctx.lineTo(px, py + s * 1.8); ctx.lineTo(px - s, py); ctx.closePath(); ctx.fill();
        } else { ctx.beginPath(); ctx.arc(px, py, s, 0, TAU); ctx.fill(); }
      }
      if (lv === 2 && Math.sin(t * 2.3 + ph) > 0.93) {   // tia điện nhỏ chớp quanh người
        ctx.strokeStyle = colA(color, 0.9); ctx.lineWidth = 2;
        let px = x - rx * 0.7, py = y - h * 0.8;
        ctx.beginPath(); ctx.moveTo(px, py);
        for (let j = 0; j < 4; j++) { px += rx * 0.35; py += h * 0.18 * (j % 2 ? -0.4 : 1); ctx.lineTo(px, py); }
        ctx.stroke();
      }
    }
    if (lv >= 5) {     // 3 viên ngọc rồng bay vòng quanh: nửa sau vẽ trước người, nửa trước vẽ sau
      for (let i = 0; i < 3; i++) {
        const a = t * 1.8 + i * TAU / 3 + ph;
        const inFront = Math.sin(a) > 0;
        if (inFront !== front) continue;
        const ox = x + Math.cos(a) * rx * 1.15, oy = y - h * 0.5 + Math.sin(a) * ry * 1.4;
        const r = (inFront ? 7 : 5) * sc;
        const gg = ctx.createRadialGradient(ox, oy, 0, ox, oy, r * 2.6);
        gg.addColorStop(0, 'rgba(255,255,255,.95)'); gg.addColorStop(0.35, rainbow(i * 3) + '0.9)'); gg.addColorStop(1, rainbow(i * 3) + '0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(ox, oy, r * 2.6, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
  function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  function hue(s) { return hash(s) % 360; }

  const imgCache = new Map();
  function avatarImg(url) {
    if (!url) return null;
    let im = imgCache.get(url);
    if (!im) { im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = url; imgCache.set(url, im); }
    return im.complete && im.naturalWidth ? im : null;
  }
  function drawAvatar(p, x, y, r, ring) {
    const im = avatarImg(p.avatar);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath();
    if (im) { ctx.clip(); ctx.drawImage(im, x - r, y - r, r * 2, r * 2); }
    else {
      const h = hue(p.name);
      ctx.fillStyle = `hsl(${h},60%,50%)`; ctx.fill();
      text(String(p.name || '?').trim().charAt(0).toUpperCase(), x, y + 1, r * 1.1, '#fff', 'center', 800);
    }
    ctx.restore();
    if (ring) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = ring; ctx.stroke(); }
  }
  function woodPanel(x, y, w, h) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(58,36,20,.92)'); g.addColorStop(1, 'rgba(36,22,12,.92)');
    ctx.fillStyle = g; rr(x, y, w, h, 18); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#d9a84e'; ctx.lineWidth = 3; rr(x, y, w, h, 18); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,168,78,.35)'; ctx.lineWidth = 1.5; rr(x + 6, y + 6, w - 12, h - 12, 13); ctx.stroke();
  }

  function drawFish(x, y, size, f, rot = 0, alpha = 1, flip = false) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y); ctx.rotate(rot);
    if (flip) ctx.scale(-1, 1);
    if (f.rarity === 'legendary' || f.rarity === 'epic') { ctx.shadowColor = f.color; ctx.shadowBlur = 28; }
    const sp = fishSprites[f.name];
    if (sp) {
      const w = size * 1.7, h = w * sp.height / sp.width;
      ctx.drawImage(sp, -w / 2, -h / 2, w, h);
      ctx.restore(); return;
    }
    if (f.rarity === 'junk') {
      ctx.fillStyle = f.body; rr(-size * 0.5, -size * 0.3, size, size * 0.6, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore(); return;
    }
    ctx.fillStyle = f.body;
    ctx.beginPath(); ctx.moveTo(-size * 0.45, 0);
    ctx.lineTo(-size * 0.85, -size * 0.32); ctx.lineTo(-size * 0.78, 0); ctx.lineTo(-size * 0.85, size * 0.32);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, size * 0.55, size * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.ellipse(size * 0.05, -size * 0.1, size * 0.35, size * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(size * 0.33, -size * 0.06, size * 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(size * 0.35, -size * 0.06, size * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ================= LỚP NƯỚC CHUYỂN ĐỘNG =================
  const fxCv = document.createElement('canvas'); fxCv.width = 540; fxCv.height = 960;
  const fx = fxCv.getContext('2d');
  let streaks = [], blobs = [], fishes = [];
  function seedWater() {
    streaks = Array.from({ length: 90 }, () => ({ ...randomWater(), life: rand(0, 1), len: rand(24, 60), sp: rand(35, 70), dur: rand(2, 4) }));
    blobs = Array.from({ length: 10 }, () => ({ ...randomWater(), r: rand(70, 150), sp: rand(15, 30) }));
    fishes = Array.from({ length: 9 }, () => {
      const p = randomWater();
      return { ...p, a: Math.random() < 0.5 ? rand(-0.4, 0.4) : Math.PI + rand(-0.4, 0.4), v: rand(25, 55), s: rand(30, 50), ph: rand(0, 6),
        name: SWIM_FISH[Math.floor(Math.random() * SWIM_FISH.length)] };
    });
  }
  function drawWater(now, dt, rain) {
    if (!grid) return;
    fx.globalCompositeOperation = 'source-over';
    fx.clearRect(0, 0, 540, 960);
    fx.save(); fx.scale(0.5, 0.5);
    // mảng sáng trôi
    for (const b of blobs) {
      const f = flowAt(b.y);
      b.x += f.x * b.sp * dt; b.y += f.y * b.sp * dt;
      if (!isWater(b.x, b.y) || b.y > H + 50) Object.assign(b, randomWater());
      const g = fx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      fx.fillStyle = g; fx.beginPath(); fx.ellipse(b.x, b.y, b.r, b.r * 0.6, 0, 0, Math.PI * 2); fx.fill();
    }
    // bóng cá bơi
    for (const f of fishes) {
      f.a += Math.sin(now / 1500 + f.ph) * 0.4 * dt;
      const nx = f.x + Math.cos(f.a) * f.v * dt, ny = f.y + Math.sin(f.a) * f.v * dt;
      if (!isWater(nx + Math.cos(f.a) * 40, ny + Math.sin(f.a) * 40) || depth(nx, ny) < 14) f.a += Math.PI * (0.5 + Math.random() * 0.5);
      else { f.x = nx; f.y = ny; }
      const wig = Math.sin(now / 120 + f.ph) * 0.25;
      const im = fishSprites[f.name];
      fx.save(); fx.translate(f.x, f.y); fx.rotate(f.a + wig * 0.15);
      if (Math.cos(f.a) < 0) fx.scale(1, -1);   // giữ lưng cá ở trên
      if (im) {
        // cá thật bơi dưới nước (hơi mờ cho giống ở dưới mặt nước)
        const w = f.s * 1.7, h = w * im.height / im.width;
        fx.globalAlpha = 0.72;
        fx.drawImage(im, -w / 2, -h / 2, w, h);
        fx.globalAlpha = 1;
      } else {
        fx.fillStyle = 'rgba(8,30,48,.30)';
        fx.beginPath(); fx.ellipse(0, 0, f.s * 0.55, f.s * 0.22, 0, 0, Math.PI * 2); fx.fill();
        fx.save(); fx.translate(-f.s * 0.5, 0); fx.rotate(wig);
        fx.beginPath(); fx.moveTo(0, 0); fx.lineTo(-f.s * 0.35, -f.s * 0.2); fx.lineTo(-f.s * 0.35, f.s * 0.2); fx.closePath(); fx.fill();
        fx.restore();
      }
      fx.restore();
    }
    // vệt nước chảy
    fx.lineCap = 'round';
    for (const s of streaks) {
      s.life += dt / s.dur;
      const f = flowAt(s.y);
      s.x += f.x * s.sp * dt; s.y += f.y * s.sp * dt;
      if (s.life >= 1 || !isWater(s.x, s.y)) { Object.assign(s, randomWater()); s.life = 0; continue; }
      const a = Math.sin(s.life * Math.PI) * (rain ? 0.5 : 0.38);
      fx.strokeStyle = `rgba(255,255,255,${a})`; fx.lineWidth = 3;
      fx.beginPath();
      fx.moveTo(s.x - f.x * s.len, s.y - f.y * s.len);
      fx.quadraticCurveTo(s.x - f.x * s.len / 2 + f.y * 6, s.y - f.y * s.len / 2 - f.x * 6, s.x, s.y);
      fx.stroke();
    }
    if (rain) { fx.fillStyle = 'rgba(20,40,70,.18)'; fx.fillRect(0, 0, W, H); }
    fx.restore();
    fx.globalCompositeOperation = 'destination-in';
    fx.drawImage(maskCv, 0, 0, 540, 960);
    ctx.drawImage(fxCv, 0, 0, W, H);
    drawMirrored(fxCv);

    // lấp lánh
    if (sparkles.length < 22 && Math.random() < 0.5) sparkles.push({ ...inView(randomWater()), t0: now, life: rand(900, 1600), s: rand(8, 16) });
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i]; const k = (now - s.t0) / s.life;
      if (k > 1) { sparkles.splice(i, 1); continue; }
      const sz = s.s * Math.sin(k * Math.PI);
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(k * 0.8);
      ctx.fillStyle = `rgba(255,255,240,${0.9 * Math.sin(k * Math.PI)})`;
      ctx.beginPath();
      ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.18, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.18, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-sz, 0); ctx.lineTo(0, sz * 0.18); ctx.lineTo(sz, 0); ctx.lineTo(0, -sz * 0.18); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // gợn tự nhiên (cá đớp mồi), khi mưa thì rất nhiều
    if (Math.random() < (rain ? 0.6 : 0.03)) { const p = inView(randomWater()); ripples.push({ x: p.x, y: p.y, t0: now, big: false, faint: true }); }
  }

  // ================= KHÔNG KHÍ =================
  const leaves = Array.from({ length: 26 }, () => newLeaf(true));
  function newLeaf(anywhere) {
    const petal = Math.random() < 0.35;
    return { x: rand(-100, W), y: anywhere ? rand(0, H) : rand(-60, -20), vx: rand(25, 60), vy: rand(30, 70), r: rand(0, 6), vr: rand(-2, 2),
      s: petal ? rand(6, 9) : rand(9, 15), petal, c: petal ? `hsl(${rand(330, 355)},80%,${rand(78, 88)}%)` : `hsl(${rand(70, 110)},55%,${rand(35, 55)}%)`, ph: rand(0, 6) };
  }
  const butterflies = Array.from({ length: 3 }, (_, i) => ({ cx: [160, 930, 120][i], cy: [620, 640, 1260][i], ph: rand(0, 6), c: ['#fff6a8', '#ffffff', '#ffb3d1'][i] }));
  const cloudShadows = Array.from({ length: 3 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(300, 460) }));
  let birds = null, nextBirds = performance.now() + 8000;

  function drawAmbient(now, dt) {
    for (const l of leaves) {
      l.x += (l.vx + Math.sin(now / 700 + l.ph) * 30) * dt; l.y += l.vy * dt; l.r += l.vr * dt;
      if (l.y > H + 30 || l.x > W + 60) Object.assign(l, newLeaf(false));
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.r);
      ctx.fillStyle = l.c;
      ctx.beginPath(); ctx.ellipse(0, 0, l.s, l.s * (l.petal ? 0.7 : 0.35), 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const b of butterflies) {
      const t = now / 1000 + b.ph;
      const x = b.cx + Math.sin(t * 0.6) * 90 + Math.sin(t * 1.7) * 20;
      const y = b.cy + Math.cos(t * 0.45) * 70 + Math.sin(t * 2.3) * 12;
      const flap = Math.abs(Math.sin(now / 70 + b.ph));
      ctx.fillStyle = b.c;
      ctx.beginPath(); ctx.ellipse(x - 5 * flap, y, 6 * flap + 1, 8, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 5 * flap, y, 6 * flap + 1, 8, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 1, y - 6, 2, 12);
    }
    if (!birds && now > nextBirds) {
      const y0 = rand(250, 1300), n = 3 + Math.floor(Math.random() * 3);
      birds = { t0: now, y0, list: Array.from({ length: n }, (_, i) => ({ dx: -i * 45 - rand(0, 20), dy: (i % 2 ? 1 : -1) * i * 18 })) };
    }
    if (birds) {
      const x0 = -150 + (now - birds.t0) * 0.16;
      for (const b of birds.list) {
        const x = x0 + b.dx, y = birds.y0 + b.dy - (now - birds.t0) * 0.03;
        const flap = Math.sin(now / 90 + b.dx) * 8;
        ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 3;   // bóng chim trên mặt đất
        ctx.beginPath(); ctx.moveTo(x + 30, y + 130); ctx.lineTo(x + 42, y + 124 + flap); ctx.lineTo(x + 54, y + 130); ctx.stroke();
        ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(x - 14, y + flap); ctx.quadraticCurveTo(x - 6, y - 6, x, y); ctx.quadraticCurveTo(x + 6, y - 6, x + 14, y + flap); ctx.stroke();
      }
      if (x0 > W + 300) { birds = null; nextBirds = now + rand(15000, 30000); }
    }
  }
  function drawCloudShadows(dt) {
    for (const c of cloudShadows) {
      c.x += 14 * dt; c.y += 6 * dt;
      if (c.x - c.r > W) { c.x = -c.r; c.y = rand(-200, H); }
      if (c.y - c.r > H) c.y = -c.r;
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
      g.addColorStop(0, 'rgba(10,20,30,.13)'); g.addColorStop(1, 'rgba(10,20,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.7, 0.3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ================= NGƯỜI CHƠI =================
  const SKIN = ['#f3cfa6', '#e8b88a', '#d9a275', '#f6d8b8'];
  function drawCodeChar(x, y, face, p, now, reeling) {
    const h = hue(p.name), id = hash(p.name);
    const style = id % 5;
    const K = 1.25;
    const bob = Math.sin(now / 420 + x * 0.01) * 1.2;
    ctx.save(); ctx.translate(x, y); ctx.scale(face * K, K);
    // chân
    ctx.fillStyle = `hsl(${(h + 200) % 360},25%,28%)`;
    rr(-9, -20, 7, 20, 3); ctx.fill(); rr(2, -20, 7, 20, 3); ctx.fill();
    // thân
    ctx.fillStyle = `hsl(${h},58%,48%)`; rr(-14, -46 + bob, 28, 30, 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(-14, -46 + bob, 28, 8, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; rr(-14, -46 + bob, 28, 30, 9); ctx.stroke();
    // tay
    ctx.fillStyle = SKIN[id % SKIN.length];
    ctx.beginPath(); ctx.arc(14, -32 + bob + (reeling ? Math.sin(now / 40) * 2 : 0), 5, 0, Math.PI * 2); ctx.fill();
    // đầu
    ctx.beginPath(); ctx.arc(0, -60 + bob, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
    ctx.fillStyle = '#2a1d14'; ctx.beginPath(); ctx.arc(7, -61 + bob, 2, 0, Math.PI * 2); ctx.fill();
    // nón / tóc
    const hy = -66 + bob;
    if (style === 0) { // nón lá
      ctx.fillStyle = '#ecd89a'; ctx.beginPath(); ctx.moveTo(-26, hy + 4); ctx.lineTo(26, hy + 4); ctx.lineTo(0, hy - 20); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#a88b4a'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (style === 1) { // mũ lưỡi trai
      ctx.fillStyle = `hsl(${(h + 150) % 360},65%,45%)`;
      ctx.beginPath(); ctx.arc(0, hy + 2, 15, Math.PI, 0); ctx.fill(); rr(4, hy - 1, 18, 5, 2); ctx.fill();
    } else if (style === 2) { // mũ tai bèo
      ctx.fillStyle = '#7d8f4e'; ctx.beginPath(); ctx.ellipse(0, hy + 2, 21, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, hy, 13, Math.PI, 0); ctx.fill();
    } else if (style === 3) { // tóc
      ctx.fillStyle = '#2b1d12'; ctx.beginPath(); ctx.arc(-2, hy + 2, 15, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    } else { // mũ rơm rộng vành
      ctx.fillStyle = '#e2c26b'; ctx.beginPath(); ctx.ellipse(0, hy + 3, 25, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, hy, 12, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#c0392b'; ctx.fillRect(-12, hy - 2, 24, 3);
    }
    ctx.restore();
    return { x: x + face * 14 * K, y: y + (-32 + bob) * K };
  }

  // Chỗ đứng khi chạy sang phụ kéo: phía sau người câu (phía bờ), xếp hàng
  function helpPos(e) {
    const target = [...ents.values()].find((o) => o.p && o.p.id === e.p.helping);
    if (!target) return null;
    const ts = spotOf(target.p.slot), tt = targetOf(target.p.slot);
    let ux = ts.x - tt.x, uy = ts.y - tt.y;
    const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L;
    const crew = [...ents.values()].filter((o) => o.p && o.p.helping === e.p.helping && !o.leaving).map((o) => o.p.id).sort();
    const idx = Math.max(0, crew.indexOf(e.p.id));
    const d = 46 + Math.floor(idx / 2) * 40;
    const side = (idx % 2 ? 1 : -1) * (14 + Math.floor(idx / 2) * 6);
    return { x: ts.x + ux * d - uy * side, y: ts.y + uy * d * 0.7 + ux * side * 0.5 + 6 };
  }
  // Vị trí hiện tại (đi mượt từ chỗ mình sang chỗ phụ kéo và ngược lại)
  function posOf(e, dt) {
    const home = spotOf(e.p.slot);
    const want = (e.p.helping && helpPos(e)) || home;
    if (!e.cur) e.cur = { x: home.x, y: home.y };
    const k = Math.min(1, dt * 4.5);
    e.cur.x += (want.x - e.cur.x) * k; e.cur.y += (want.y - e.cur.y) * k;
    e.walking = Math.hypot(want.x - e.cur.x, want.y - e.cur.y) > 4;
    e.away = Math.hypot(e.cur.x - home.x, e.cur.y - home.y) > 6;
    return e.cur;
  }

  function drawPlayer(e, now) {
    const p = e.p;
    let alpha = Math.min(1, (now - e.born) / 500);
    if (e.leaving) alpha = Math.max(0, 1 - (now - e.leaving) / 600);
    if (alpha <= 0) return;
    const cur = posOf(e, frameDt);
    const face = faceOfEnt(e);
    const hop = e.walking ? -Math.abs(Math.sin(now / 85)) * 9 : 0;   // nhún nhảy khi chạy
    e.hop = hop;
    const x = cur.x, y = cur.y + hop;
    const fk = fightK(e, now);
    const reeling = fk >= 0;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, (1 - Math.min(1, (now - e.born) / 500)) * -30);

    // phao + dây (khi đang ở chỗ mình)
    const geo = rodGeom(e, now);
    const tip = geo ? geo.tip : rodTip(e, now);
    const bob = bobberPos(e, now);
    const showLine = !e.away;
    if (showLine && !bob.hang && p.state === 'waiting' && now > e.nextRipple) {
      e.nextRipple = now + rand(1800, 3200);
      ripples.push({ x: bob.x, y: bob.y, t0: now, big: false });
    }
    if (reeling) { drawHookedFish(e, bob, now); e.lastBob = { x: bob.x, y: bob.y, at: now }; }
    if (e.snap) drawEscapingFish(e, now);
    // màu dây theo cấp cần
    const rodLv = p.rod || 0;
    const rodInfo = (S.rods || [])[rodLv];
    const lineColor = rodLv > 0 && rodInfo ? rodInfo.color : 'rgba(255,255,255,.9)';
    if (showLine) {
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    if (reeling) {
      // dây căng, rung theo lực cá
      const mx = (tip.x + bob.x) / 2, my = (tip.y + bob.y) / 2;
      const L = Math.hypot(bob.x - tip.x, bob.y - tip.y) || 1;
      const vib = Math.sin(now / 18) * (1.5 + fightPow(e) / 25);
      ctx.quadraticCurveTo(mx - (bob.y - tip.y) / L * vib, my + (bob.x - tip.x) / L * vib, bob.x, bob.y);
      ctx.lineWidth = rodLv >= 3 ? 2.6 : 2;
    } else {
      ctx.quadraticCurveTo((tip.x + bob.x) / 2, Math.max(tip.y, bob.y) + 30, bob.x, bob.y);
      ctx.lineWidth = rodLv >= 3 ? 2.2 : 1.6;
    }
    ctx.strokeStyle = lineColor;
    if (rodLv >= 3) { ctx.save(); ctx.shadowColor = lineColor; ctx.shadowBlur = 8; ctx.stroke(); ctx.restore(); }
    else ctx.stroke();
    // đầu cần lấp lánh với cần xịn
    if (rodLv >= 3) {
      const tw = 0.6 + Math.sin(now / 160 + p.slot) * 0.4;
      ctx.save(); ctx.globalAlpha *= tw; ctx.fillStyle = lineColor; ctx.shadowColor = lineColor; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(tip.x, tip.y, 3 + rodLv * 0.6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    drawBaitGlow(p, bob, now);
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(bob.x, bob.y, 6, Math.PI, 0); ctx.fill();
    ctx.fillStyle = bob.under ? 'rgba(255,255,255,.4)' : '#fff'; ctx.beginPath(); ctx.arc(bob.x, bob.y, 6, 0, Math.PI); ctx.fill();
    }

    // bóng
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, cur.y, 24, 8, 0, 0, Math.PI * 2); ctx.fill();

    // nhân vật
    const spr = spriteFor(p);
    let headTop = y - 92;
    const bodyH = spr ? (spr.fy - spr.top) * spr.k : 92;
    drawAura(rodLv, x, y, bodyH, now, hash(p.id), AURA_COLOR[rodLv] || lineColor, false);
    if (spr) {
      const breathe = 1 + Math.sin(now / 520 + x) * 0.012;
      ctx.save(); ctx.translate(x, y); ctx.scale(face, 1); ctx.rotate(rodAngle(e, now));
      ctx.scale(spr.k, spr.k * breathe);
      if (rodLv > 0 && !(S.settings.fx && S.settings.fx.aura === false)) {
        // viền phát sáng quanh người theo màu cần (cần càng xịn càng sáng)
        const pulse = 0.7 + 0.3 * Math.sin(now / 260 + x);
        ctx.shadowColor = rodLv >= 5 ? `hsl(${(now / 7) % 360},100%,62%)` : (AURA_COLOR[rodLv] || lineColor);
        ctx.shadowBlur = (6 + rodLv * 5) * pulse;
        ctx.drawImage(spr.cv, -spr.fx, -spr.fy);
        if (rodLv >= 3) ctx.drawImage(spr.cv, -spr.fx, -spr.fy);
        ctx.shadowBlur = 0;
      }
      ctx.drawImage(spr.cv, -spr.fx, -spr.fy);
      ctx.restore();
      if (geo) drawRod(geo, rodLv, now);   // cần vẽ bằng code, uốn cong theo lực cá
      headTop = y - (spr.fy - spr.top) * spr.k;
    } else {
      const hand = drawCodeChar(x, y, face, p, now, reeling);
      ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hand.x - face * 6, hand.y + 8);
      ctx.quadraticCurveTo(hand.x + face * 14, tip.y + (reeling ? 30 : 10), tip.x, tip.y); ctx.stroke();
    }

    drawAura(rodLv, x, y, bodyH, now, hash(p.id), AURA_COLOR[rodLv] || lineColor, true);
    // bảng tên
    const rank = S.board.findIndex((b) => b.id === p.id);
    const name = clip(p.name, 11);
    const score = '★' + p.score;
    ctx.font = `700 20px ${FONT}`;
    const nw = ctx.measureText(name).width;
    ctx.font = `800 17px ${FONT}`;
    const sw = ctx.measureText(score).width;
    const hasAv = !!p.avatar;
    const av = hasAv ? 40 : 0;
    const rb = rodLv > 0 ? 30 : 0;  // huy hiệu cấp cần
    const tw = 22 + av + nw + 8 + sw + rb;
    const ty = headTop - 20;
    const lx = x - tw / 2;
    ctx.fillStyle = rank === 0 ? 'rgba(120,80,0,.85)' : 'rgba(10,20,30,.72)';
    rr(lx, ty - 15, tw, 30, 15); ctx.fill();
    if (rank >= 0 && rank < 3) { ctx.strokeStyle = ['#ffd700', '#d9e2ec', '#e3a36b'][rank]; ctx.lineWidth = 2; ctx.stroke(); }
    if (hasAv) drawAvatar(p, lx + 18, ty, 23, '#fff');
    if (S.gifters && S.gifters[0] && S.gifters[0].id === p.id) {
      const bob = Math.sin(now / 300) * 4;
      text('👑', x, ty - 44 + bob, 44, '#fff', 'center', 900);
      text('VUA AO CÁ', x, ty - 82 + bob, 20, '#ffd84d', 'center', 900, '#3a1d00', 5);
    }
    text(name, lx + 11 + av, ty + 1, 20, '#fff', 'left');
    text(score, lx + 11 + av + nw + 8, ty + 1, 17, '#ffe08a', 'left', 800);
    if (rb) {
      const bx = lx + tw - rb - 2;
      ctx.fillStyle = lineColor; rr(bx, ty - 11, 26, 22, 11); ctx.fill();
      text(AURA_ICON[rodLv] || String(rodLv), bx + 13, ty + 1, 15, '#2a1a0a', 'center', 900);
    }
    if (camCur && camCur.kind === 'join' && camCur.id === p.id) {
      const age = camCur.until - now;
      const pop = Math.min(1, (now - (camCur.until - (S.settings.cam && S.settings.cam.joinSec || 4) * 1000)) / 350);
      const R = 52 * (0.6 + 0.4 * pop);
      let ay = ty - 40 - R;
      // nhân vật sát mép trên (bị tiêu đề che) thì hiện avatar bên dưới chân
      const screenY = (ay - R - 40 - cam.y) * cam.z + H / 2;
      if (screenY < 200) ay = y + 40 + R;
      ctx.save();
      ctx.globalAlpha *= Math.min(1, age / 400);
      ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#ffd84d'; ctx.beginPath(); ctx.arc(x, ay, R + 7, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      drawAvatar(p, x, ay, R, '#fff');
      text('👋 Chào mừng!', x, ay - R - 26, 28, '#fff', 'center', 900, '#2a1a0a', 6);
      ctx.restore();
    }
    // hiệu ứng lên cần: vòng sáng + chữ bay lên
    if (e.rodFx) {
      const age = now - e.rodFx.t0;
      if (age > 3600) e.rodFx = null;
      else {
        const k = age / 3600;
        ctx.save();
        ctx.globalAlpha *= 1 - k;
        ctx.strokeStyle = e.rodFx.color; ctx.lineWidth = 5; ctx.shadowColor = e.rodFx.color; ctx.shadowBlur = 20;
        ctx.beginPath(); ctx.ellipse(x, y - 4, 20 + k * 90, 8 + k * 36, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        // cột sáng đột phá từ trời xuống
        ctx.save(); ctx.globalAlpha *= (1 - k) * 0.8;
        const pg = ctx.createLinearGradient(x, y - 900, x, y);
        pg.addColorStop(0, colA(e.rodFx.color, 0)); pg.addColorStop(0.7, colA(e.rodFx.color, 0.55)); pg.addColorStop(1, colA('#ffffff', 0.9));
        ctx.fillStyle = pg; const pw = 40 + (e.rodFx.lv || 1) * 12; ctx.fillRect(x - pw / 2 * (1 - k * 0.5), y - 900, pw * (1 - k * 0.5), 900);
        ctx.restore();
        text(e.rodFx.text, x, ty - 70 - k * 60, 40, e.rodFx.color, 'center', 900, '#2a1a0a', 7);
        ctx.restore();
        if (Math.random() < 0.5) sparkles.push({ x: x + rand(-50, 50), y: y - rand(0, 130), t0: now, life: 700, s: rand(8, 14) });
      }
    }
    if (rank >= 0 && rank < 3) text(['👑', '🥈', '🥉'][rank], lx - 4, ty - 14, 22, '#fff');
    // huy hiệu
    if (p.pending > 0) {
      const pulse = 1 + Math.sin(now / 150) * 0.08;
      ctx.save(); ctx.translate(x + tw / 2 + 4, ty - 4); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ff4d8d'; rr(-4, -14, 52, 28, 14); ctx.fill();
      text('🎁' + p.pending, 22, 1, 18, '#fff');
      ctx.restore();
    }
    // ô báo mồi đang dùng + thời gian còn lại, ví dụ "🖤 Hắc Ma 4:59"
    let extra = 0;
    const serverNow = Date.now() - skew;
    const pills = [];
    const baitLeft = (p.baitUntil || 0) - serverNow;
    const bait = p.baitTier > 0 && baitLeft > 0 ? (S.baits || [])[p.baitTier] : null;
    if (bait) {
      const sec = Math.ceil(baitLeft / 1000);
      const time = sec >= 3600 ? `${Math.floor(sec / 3600)}h${String(Math.floor(sec % 3600 / 60)).padStart(2, '0')}`
        : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      pills.push({ label: `${bait.icon} ${bait.short} ${time}`, color: bait.color, blink: sec <= 30, glow: p.baitTier >= 4 });
    }
    // câu liên tục nhờ thả tim
    const fastLeft = (p.fastUntil || 0) - serverNow;
    if (fastLeft > 0) pills.push({ label: `❤️ ${Math.ceil(fastLeft / 1000)}s`, color: '#ff7aa8', pulse: true });
    if (pills.length) {
      ctx.font = `800 16px ${FONT}`;
      pills.forEach((pl) => { pl.w = ctx.measureText(pl.label).width + 18; });
      const total = pills.reduce((s, pl) => s + pl.w, 0) + (pills.length - 1) * 6;
      let px = x - total / 2;
      const by3 = ty - 38;
      for (const pl of pills) {
        ctx.save();
        if (pl.blink) ctx.globalAlpha *= 0.55 + Math.abs(Math.sin(now / 200)) * 0.45;   // mồi sắp hết thì nhấp nháy
        if (pl.glow) { ctx.shadowColor = pl.color; ctx.shadowBlur = 12; }
        const sc = pl.pulse ? 1 + Math.abs(Math.sin(now / 180)) * 0.06 : 1;
        ctx.translate(px + pl.w / 2, by3); ctx.scale(sc, sc);
        ctx.fillStyle = 'rgba(20,12,6,.85)'; rr(-pl.w / 2, -11, pl.w, 22, 11); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = pl.color; ctx.lineWidth = 2; ctx.stroke();
        text(pl.label, 0, 1, 16, pl.color, 'center', 800);
        ctx.restore();
        px += pl.w + 6;
      }
      extra += 26;
    }
    // hiệu ứng vừa nhận mồi
    if (e.baitFx) {
      const age = now - e.baitFx.t0;
      if (age > 2200) e.baitFx = null;
      else {
        const k = age / 2200;
        ctx.save(); ctx.globalAlpha *= 1 - k;
        text(e.baitFx.text, x, ty - 40 - extra - k * 50, 22, e.baitFx.color, 'center', 900, '#2a1a0a', 5);
        ctx.restore();
      }
    }
    // cá khủng: thanh lực kéo (xanh = người kéo thắng, đỏ = cá thắng)
    const tg = reeling ? tugOf(p.id) : null;
    if (tg) {
      // vẽ sau cùng (đè lên tiêu đề); nếu sát mép trên thì đưa xuống dưới chân
      let by = ty - 34 - extra - 14;
      if (by < 250) by = cur.y + 24;
      else extra += 40;
      tugMeters.push({ x, by, tg, alpha });
    }
    // đang kéo cá: dấu chấm than lúc cắn câu, thanh tiến độ với cá hiếm
    if (reeling) {
      const since = now - e.fight.t0;
      const pw = fightPow(e);
      if (pw >= 48 && !tg) {
        const bw2 = 84, bx2 = x - bw2 / 2, by2 = ty - 30 - extra - (extra ? 8 : 0);
        extra += 18;
        ctx.fillStyle = 'rgba(0,0,0,.65)'; rr(bx2, by2, bw2, 10, 5); ctx.fill();
        ctx.fillStyle = e.fight.color; rr(bx2 + 2, by2 + 2, Math.max(6, (bw2 - 4) * fk), 6, 3); ctx.fill();
      }
      if (since < 900) {
        const s = 1 + Math.sin(Math.min(1, since / 200) * Math.PI) * 0.5;
        const label = pw >= 70 ? '❗❗❗' : pw >= 48 ? '❗❗' : '❗';
        ctx.save(); ctx.translate(x, ty - 44 - extra); ctx.scale(s, s);
        ctx.globalAlpha *= Math.min(1, (900 - since) / 200);
        text(label, 0, 0, 30, '#fff', 'center', 900, 'rgba(0,0,0,.6)', 4);
        ctx.restore();
      }
    }
    // chat
    if (e.bubble && now < e.bubble.until) {
      const t = clip(e.bubble.text, 22);
      ctx.font = `600 21px ${FONT}`;
      const bw = Math.min(300, ctx.measureText(t).width + 24);
      const bx = clampView(x - bw / 2, bw);
      const by = ty - 62 - extra;
      ctx.globalAlpha = alpha * Math.min(1, (e.bubble.until - now) / 400);
      ctx.fillStyle = '#fff'; rr(bx, by, bw, 38, 13); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 7, by + 37); ctx.lineTo(x, by + 48); ctx.lineTo(x + 7, by + 37); ctx.fill();
      text(t, bx + bw / 2, by + 19, 21, '#14213d', 'center', 600);
    }
    // chỗ neo cho bảng thông tin (vẽ sau cùng, phía trên mọi thứ của nhân vật)
    e.infoAnchor = { x, top: ty - 30 - extra - (e.bubble && now < e.bubble.until ? 48 : 0), foot: cur.y };
    ctx.restore();
  }

  // ================= HIỆU ỨNG =================
  function drawRipples(now) {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]; const k = (now - r.t0) / (r.big ? 1000 : 1400);
      if (k > 1) { ripples.splice(i, 1); continue; }
      const a = (r.faint ? 0.35 : 0.75) * (1 - k);
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = r.big ? 3 : 2;
      const R = r.big ? 70 : r.faint ? 26 : 34;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 6 + k * R, 3 + k * R * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      if (r.big && k > 0.2) { ctx.beginPath(); ctx.ellipse(r.x, r.y, (k - 0.2) * R, (k - 0.2) * R * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (ripples.length > 120) ripples.splice(0, ripples.length - 120);
  }
  function drawDrops(now, dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; const age = now - d.t0;
      if (age > d.life) { drops.splice(i, 1); continue; }
      d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      ctx.fillStyle = `rgba(220,245,255,${1 - age / d.life})`;
      ctx.beginPath(); ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawFlyers(now) {
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i]; const age = now - f.t0;
      if (age > 2700) { flyers.splice(i, 1); continue; }
      const sp = f.ent && f.ent.p ? spotOf(f.ent.p.slot) : { x: f.from.x, y: f.from.y };
      const to = { x: sp.x, y: sp.y - 205 };
      const dur = f.big ? 1100 : 800;
      let x, y, rot;
      if (age < dur) {
        const k = age / dur;
        x = f.from.x + (to.x - f.from.x) * k;
        y = f.from.y + (to.y - f.from.y) * k - Math.sin(k * Math.PI) * (f.big ? 260 : 150);
        rot = Math.sin(age / 50) * 0.6;
      } else { x = to.x; y = to.y + Math.sin(age / 200) * 4; rot = Math.sin(age / 90) * 0.15; }
      const a = age > 2300 ? 1 - (age - 2300) / 400 : 1;
      const sz = Math.min(70, f.fish.size) * (f.big ? 1.25 : 1);
      drawFish(x, y, sz, f.fish, rot, a, f.from.x > to.x);
      if (age > dur) {
        ctx.save(); ctx.globalAlpha = a;
        const label = `${clip(f.fish.name, 14)} ${f.fish.weight}kg`;
        ctx.font = `800 20px ${FONT}`;
        const w = ctx.measureText(label).width + 18;
        const lx = clampView(x - w / 2, w);
        const ly = y - sz * 0.45 - 36;
        ctx.fillStyle = 'rgba(0,0,0,.72)'; rr(lx, ly, w, 30, 13); ctx.fill();
        text(label, lx + w / 2, ly + 15, 20, f.fish.color, 'center', 800);
        ctx.restore();
      }
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i]; const age = now - p.t0;
      if (age < 0) continue;
      if (age > 1400) { popups.splice(i, 1); continue; }
      ctx.save(); ctx.globalAlpha = 1 - age / 1400;
      text(p.text, p.x + 60, p.y - age / 14, 32, p.color, 'center', 900, '#000', 6);
      ctx.restore();
    }
  }

  const raindrops = Array.from({ length: 140 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 900 + Math.random() * 600 }));
  function drawRain(dt) {
    ctx.strokeStyle = 'rgba(210,230,255,.45)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (const d of raindrops) {
      d.y += d.v * dt; d.x -= d.v * dt * 0.12;
      if (d.y > H) { d.y = -20; d.x = Math.random() * (W + 200); }
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 5, d.y - 28);
    }
    ctx.stroke();
  }

  // ================= GIAO DIỆN =================
  function drawHeader() {
    const g = ctx.createLinearGradient(0, 0, 0, 290);
    g.addColorStop(0, 'rgba(10,15,20,.7)'); g.addColorStop(1, 'rgba(10,15,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 290);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 10;
    text(S.settings.title || 'AO CÁ VUI VẺ', W / 2, 56, 62, '#ffd84d', 'center', 900, '#5a2a00', 12);
    ctx.restore();
    text(`🎣 ${S.players.length} cần thủ đang câu`, W / 2, 110, 26, '#fff', 'center', 700, 'rgba(0,0,0,.6)', 5);
    // thanh tim
    const bw = 760, bh = 42, bx = (W - bw) / 2, by = 134;
    const rain = Date.now() - skew < S.rainUntil;
    ctx.fillStyle = 'rgba(20,12,6,.75)'; rr(bx, by, bw, bh, 21); ctx.fill();
    ctx.strokeStyle = '#d9a84e'; ctx.lineWidth = 2; ctx.stroke();
    if (rain) {
      const left = Math.max(0, Math.ceil((S.rainUntil - (Date.now() - skew)) / 1000));
      ctx.fillStyle = '#ffc93c'; rr(bx + 4, by + 4, Math.max(34, (bw - 8) * left / Math.max(1, S.settings.rainSeconds || 30)), bh - 8, 17); ctx.fill();
      text(`🌧 MƯA CÁ! Câu nhanh x2 — còn ${left}s`, W / 2, by + bh / 2 + 1, 23, '#3a1d00', 'center', 900);
    } else {
      const k = Math.min(1, S.likeEnergy / Math.max(1, S.likeGoal));
      if (k > 0) {
        const gg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gg.addColorStop(0, '#ff4d8d'); gg.addColorStop(1, '#ff9ebb');
        ctx.fillStyle = gg; rr(bx + 4, by + 4, Math.max(34, (bw - 8) * k), bh - 8, 17); ctx.fill();
      }
      text(`❤ ${S.likeEnergy}/${S.likeGoal} — Thả đủ tim để MƯA CÁ`, W / 2, by + bh / 2 + 1, 23, '#fff', 'center', 800, 'rgba(0,0,0,.5)', 4);
    }
  }

  function drawJackpot(now) {
    const w = S.settings.win || {};
    const bw = 760, bh = 46, bx = (W - bw) / 2, by = 186;
    const gold = Date.now() - skew < (S.goldUntil || 0);
    if (!gold && w.jackpot === false) return;
    ctx.save();
    if (gold) {
      const left = Math.max(0, Math.ceil(((S.goldUntil || 0) - (Date.now() - skew)) / 1000));
      const pulse = 0.85 + Math.sin(now / 150) * 0.15;
      ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 25 * pulse;
      const gg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      gg.addColorStop(0, '#ffb703'); gg.addColorStop(0.5, '#ffe066'); gg.addColorStop(1, '#ffb703');
      ctx.fillStyle = gg; rr(bx, by, bw, bh, 23); ctx.fill();
      ctx.shadowBlur = 0;
      text(`⏰ GIỜ VÀNG: cả ao x2 điểm — còn ${left}s`, W / 2, by + bh / 2 + 1, 26, '#5a2a00', 'center', 900);
    } else {
      const goal = Math.max(1, w.jackpotGoal || 300);
      const k = Math.min(1, (S.jackpot || 0) / goal);
      ctx.fillStyle = 'rgba(40,24,0,.8)'; rr(bx, by, bw, bh, 23); ctx.fill();
      ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 2.5; ctx.stroke();
      if (k > 0) {
        const gg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gg.addColorStop(0, '#f5a400'); gg.addColorStop(1, '#ffe066');
        ctx.fillStyle = gg; rr(bx + 4, by + 4, Math.max(38, (bw - 8) * k), bh - 8, 19); ctx.fill();
        // ánh sáng chạy trên thanh
        const sx = bx + ((now / 6) % (bw + 200)) - 100;
        ctx.save(); rr(bx + 4, by + 4, Math.max(38, (bw - 8) * k), bh - 8, 19); ctx.clip();
        const sh = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0);
        sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,.55)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sh; ctx.fillRect(sx - 60, by, 120, bh); ctx.restore();
      }
      text(`💰 HŨ VÀNG ${S.jackpot || 0}/${goal} xu — tặng quà làm NỔ HŨ!`, W / 2, by + bh / 2 + 1, 24, k > 0.45 ? '#3a1d00' : '#fff', 'center', 900, k > 0.45 ? null : 'rgba(0,0,0,.6)', 4);
    }
    ctx.restore();
  }

  function drawBoard() {
    const x0 = 16, y0 = 1610, w = 500, rowH = 46;
    woodPanel(x0, y0, w, 300);
    const gifters = S.gifters || [];
    const rich = gifters.length > 0 && Math.floor(performance.now() / 9000) % 2 === 1;
    text(rich ? '👑 TOP ĐẠI GIA' : '🏆 TOP CẦN THỦ', x0 + w / 2, y0 + 30, 28, rich ? '#ffb3f0' : '#ffd84d', 'center', 900);
    const medals = ['#ffd700', '#d9e2ec', '#e3a36b', '#8fb8de', '#8fb8de'];
    const rows = rich ? gifters.slice(0, 5) : S.board.slice(0, 5);
    for (let i = 0; i < 5; i++) {
      const yy = y0 + 78 + i * rowH;
      const r = rows[i];
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.08)';
      rr(x0 + 12, yy - rowH / 2 + 3, w - 24, rowH - 6, 12); ctx.fill();
      ctx.fillStyle = medals[i]; ctx.beginPath(); ctx.arc(x0 + 38, yy, 16, 0, Math.PI * 2); ctx.fill();
      text(String(i + 1), x0 + 38, yy + 1, 20, '#2a1a0a', 'center', 900);
      if (!r) { text('—', x0 + 90, yy, 22, 'rgba(255,255,255,.3)', 'left'); continue; }
      drawAvatar(r, x0 + 78, yy, 16, medals[i]);
      text(clip(r.name, 13), x0 + 102, yy - 8, 22, '#fff', 'left', 700);
      if (rich) {
        text(i === 0 ? '👑 Vua ao cá' : 'Đã tặng quà', x0 + 102, yy + 13, 15, '#ffb3f0', 'left', 600);
        text(`${r.coins} xu`, x0 + w - 24, yy, 26, '#ffb3f0', 'right', 900);
        continue;
      }
      text(r.best ? clip(`${r.best.name} ${r.best.weight}kg`, 22) : '', x0 + 102, yy + 13, 15, '#a7e3ff', 'left', 600);
      text(String(r.score), x0 + w - 24, yy, 26, '#ffd84d', 'right', 900);
    }
  }

  // nhật ký câu cá đã bỏ khỏi màn hình (thay bằng bảng CÁCH CHƠI); chỉ còn báo hàng chờ
  function drawFeed() {
    const x0 = 528, y0 = 1606, w = 538;
    if (S.queue && S.queue.length) {
      ctx.fillStyle = 'rgba(230,57,70,.92)'; rr(x0 + w / 2 - 170, y0 - 50, 340, 40, 20); ctx.fill();
      text(`⏳ ${S.queue.length} người đang chờ chỗ`, x0 + w / 2, y0 - 29, 21, '#fff');
    }
  }

  const HELP = { x: 528, y: 1606, w: 538, h: 304 };
  // Bảng CÁCH CHƠI xoay 3 trang: luật chơi (lâu nhất) → quà đổi mồi → quà lên cần
  function drawHelp() {
    const { x, y, w, h } = HELP;
    const kw = (S.settings.joinKeyword || '').trim() || 'câu';
    const rods = S.rods || [];
    const baits = S.baits || [];
    const PAGES = [['rules', 9000], ['win', 8000], ['bait', 7000], ['rules', 9000], ['win', 8000], ['rod', 7000]];
    const total = PAGES.reduce((a, p) => a + p[1], 0);
    const tnow = performance.now();
    let t = tnow % total, idx = 0;
    while (t >= PAGES[idx][1]) { t -= PAGES[idx][1]; idx++; }
    const [kind, dur] = PAGES[idx];
    const fade = Math.min(1, t / 300, (dur - t) / 300);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#ffe58a'); g.addColorStop(1, '#ffc93c');
    ctx.fillStyle = g; rr(x, y, w, h, 24); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 4; rr(x, y, w, h, 24); ctx.stroke();
    const title = kind === 'rules' ? '📖 CÁCH CHƠI' : kind === 'win' ? '🏆 TẶNG QUÀ LÀ THẮNG' : kind === 'bait' ? '🎁 QUÀ → MỒI CÂU' : '🎁 QUÀ → CẦN CÂU';
    ctx.fillStyle = kind === 'rules' ? '#c0392b' : kind === 'win' ? '#d97706' : '#7b2cbf'; rr(x + 10, y + 10, w - 20, 50, 16); ctx.fill();
    const fit = (line, max, min, tx, ty, color, maxW, align = 'left') => {
      let fs = max;
      ctx.font = `900 ${fs}px ${FONT}`;
      while (fs > min && ctx.measureText(line).width > maxW) { fs--; ctx.font = `900 ${fs}px ${FONT}`; }
      text(line, tx, ty, fs, color, align, 900);
    };
    ctx.save(); ctx.globalAlpha = fade;
    fit(title, 32, 20, x + w / 2, y + 36, '#fff', w - 40, 'center');
    if (kind === 'rules') {
      const rules = [
        `💬 Gõ "${clip(kw, 10).toUpperCase()}" để vào câu`,
        '❤️ Thả tim = câu liên tục',
        '🎁 Quà to = CHẮC CHẮN cá hiếm',
        '💪 Cá khủng: gõ "KÉO" phụ kéo',
      ];
      rules.forEach((line, i) => fit(line, 34, 22, x + 22, y + 92 + i * 44, '#3a1d00', w - 40));
      fit('⌨️ Lệnh: kho mồi · xem cần · đổi chỗ · top', 24, 16, x + w / 2, y + 274, '#7a2b00', w - 40, 'center');
    } else {
      // bảng: quà (giá xu) → phần thưởng
      const ww = S.settings.win || {};
      const rows = kind === 'win'
        ? [[`🔵 Quà từ ${ww.rare || 5} xu`, '', `Cá Hiếm x${ww.rareMult || 2}`],
          [`🟣 Quà từ ${ww.epic || 20} xu`, '', `Sử thi x${ww.epicMult || 2}`],
          [`🟡 Quà từ ${ww.legend || 99} xu`, '', `Huyền thoại x${ww.legendMult || 3}`],
          ['💰 Đầy hũ vàng', '', 'NỔ HŨ + giờ vàng']]
        : kind === 'bait'
        ? [...baits.slice(2).map((b) => [`${b.giftIcon || '🎁'} ${b.gift || 'Quà'}`, `${b.minGift} xu`, `${b.icon} ${b.short} ${b.minutes}′`]),
          ['➕ Follow / Chia sẻ', '', `🌾 Cám ${(baits[1] || {}).minutes || 3}′`]]
        : rods.slice(1).map((r) => [`${r.giftIcon || '🎁'} ${r.gift || 'Quà'}`, `${r.need} xu`, r.name]);
      const rowH = Math.min(44, 200 / rows.length);
      rows.forEach(([gift, coins, reward], i) => {
        const ry = y + 92 + i * rowH;
        if (i % 2 === 0) { ctx.fillStyle = 'rgba(138,90,0,.12)'; rr(x + 12, ry - rowH / 2 + 2, w - 24, rowH - 4, 10); ctx.fill(); }
        fit(gift, 28, 13, x + 22, ry, '#3a1d00', 220);
        fit(coins, 24, 16, x + 300, ry, '#b45309', 80, 'right');
        fit('→ ' + reward, 28, 18, x + w - 20, ry, '#7a2b00', 210, 'right');
      });
      if (kind === 'win') fit('Combo cộng dồn · không đứt dây · 👑 tặng nhiều nhất = Vua ao', 21, 15, x + w / 2, y + 286, '#7a2b00', w - 40, 'center');
      else if (kind === 'rod') fit('Tích đủ xu từ nhiều quà cũng được lên cần', 21, 15, x + w / 2, y + 286, '#7a2b00', w - 40, 'center');
      else fit('Quà to hơn mốc vẫn được mồi của mốc đó', 21, 15, x + w / 2, y + 286, '#7a2b00', w - 40, 'center');
    }
    ctx.restore();
  }

  function drawToasts(now) {
    let y = 1336;
    for (let i = toasts.length - 1; i >= 0; i--) {
      const t = toasts[i]; const age = now - t.t0;
      if (age > 4500) { toasts.splice(i, 1); continue; }
      const a = Math.min(1, age / 250, (4500 - age) / 400);
      const slide = (1 - Math.min(1, age / 250)) * 60;
      ctx.save(); ctx.globalAlpha = a;
      const s = clip(t.text, 44);
      ctx.font = `800 25px ${FONT}`;
      const w = Math.min(W - 80, ctx.measureText(s).width + 50);
      ctx.fillStyle = t.kind === 'gift' ? 'rgba(255,77,141,.95)' : t.kind === 'rod' ? 'rgba(140,60,200,.95)' : 'rgba(42,157,143,.95)';
      rr(W / 2 - w / 2 + slide, y - 25, w, 50, 25); ctx.fill();
      text(s, W / 2 + slide, y + 1, 25, '#fff', 'center', 800);
      ctx.restore();
      y -= 60;
    }
  }

  function drawBanner(now) {
    if (!banners.length) return;
    if (wins.length && banners[0].kind !== 'jackpot') return;   // đang có màn THẮNG thì banner khác chờ
    const b = banners[0];
    if (!b.t0) b.t0 = now;
    const age = now - b.t0, dur = b.kind === 'big' ? 2800 : 3800;
    if (age > dur) { banners.shift(); return; }
    const s = age < 300 ? 0.6 + 0.4 * (age / 300) : 1;
    const a = age > dur - 400 ? (dur - age) / 400 : Math.min(1, age / 200);
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(W / 2, 880); ctx.scale(s, s);
    if (b.kind === 'big') {
      const col = b.color || '#ffd84d';
      ctx.shadowColor = col; ctx.shadowBlur = 40;
      ctx.fillStyle = 'rgba(20,12,6,.92)'; rr(-450, -150, 900, 300, 36); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.stroke();
      text('🐋 CÁ KHỦNG! 🐋', 0, -70, 74, col, 'center', 900, '#000', 10);
      text(`${clip(b.name, 18)} dính cá ${b.label || ''}`, 0, 5, 36, '#fff', 'center', 800);
      text('Gõ "KÉO" để giúp  ·  Gõ "HỤT" để phá', 0, 70, 36, '#7ae582', 'center', 900, '#000', 6);
    } else if (b.kind === 'jackpot') {
      ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 50;
      ctx.fillStyle = 'rgba(60,30,0,.94)'; rr(-460, -160, 920, 320, 40); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 8; ctx.stroke();
      text('💰 NỔ HŨ VÀNG! 💰', 0, -60, 84, '#ffd84d', 'center', 900, '#3a1d00', 12);
      text(`${clip(b.name, 18)} làm nổ hũ!`, 0, 20, 40, '#fff', 'center', 800);
      text('⏰ GIỜ VÀNG: cả ao x2 điểm!', 0, 90, 38, '#7ae582', 'center', 900, '#000', 6);
    } else if (b.kind === 'rain') {
      ctx.fillStyle = 'rgba(20,30,60,.9)'; rr(-430, -140, 860, 280, 36); ctx.fill();
      ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 6; ctx.stroke();
      text('🌧 MƯA CÁ! 🌧', 0, -45, 80, '#ffd84d', 'center', 900, '#3a1d00', 10);
      text('Cả ao câu nhanh gấp đôi, cá hiếm dễ lên hơn!', 0, 60, 32, '#fff', 'center', 700);
    } else {
      const f = b.fish;
      ctx.shadowColor = f.color; ctx.shadowBlur = 50;
      ctx.fillStyle = 'rgba(20,12,6,.93)'; rr(-450, -220, 900, 440, 36); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = f.color; ctx.lineWidth = 8; ctx.stroke();
      ctx.save(); ctx.rotate(age / 1200); ctx.globalAlpha = 0.18; ctx.fillStyle = f.color;
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -200); ctx.lineTo(30, -200); ctx.fill(); }
      ctx.restore();
      text(f.rarityLabel.toUpperCase() + '!', 0, -165, 62, f.color, 'center', 900, '#000', 10);
      drawFish(0, -20, 190, f, Math.sin(age / 200) * 0.1);
      text(clip(b.name, 20), 0, 105, 40, '#fff', 'center', 800);
      text(`câu được ${f.name} ${f.weight}kg  +${f.points}`, 0, 165, 32, f.color, 'center', 800);
    }
    ctx.restore();
  }

  function drawFishGallery() {
    if (!/[?&]fish/.test(location.search)) return;
    ctx.fillStyle = 'rgba(10,40,60,.92)'; ctx.fillRect(0, 0, W, H);
    Object.keys(FISH_FILES).forEach((name, i) => {
      const cx = 108 + (i % 5) * 216, cy = 170 + Math.floor(i / 5) * 420;
      drawFish(cx, cy, 90, { name, rarity: 'common', body: '#888' }, 0, 1);
      text(name + (fishSprites[name] ? '' : ' (chưa có)'), cx, cy + 120, 21, '#fff');
    });
  }
  // Bảng thông tin trả lời lệnh (kho mồi, xem cần, điểm...) hiện trên đầu nhân vật
  const INFO_MS = 7000;
  function drawInfoPanels(now) {
    for (const e of ents.values()) {
      const inf = e.info;
      if (!inf || !e.infoAnchor) continue;
      const age = now - inf.t0;
      if (age > INFO_MS) { e.info = null; continue; }
      const a = Math.min(1, age / 200, (INFO_MS - age) / 400);
      ctx.font = `900 22px ${FONT}`;
      let w = ctx.measureText(inf.title).width;
      ctx.font = `700 19px ${FONT}`;
      for (const l of inf.lines) w = Math.max(w, ctx.measureText(l.t).width);
      w += 30;
      const h = 40 + inf.lines.length * 27;
      const anc = e.infoAnchor;
      const x = clampView(anc.x - w / 2, w);
      let y = anc.top - h - 6;
      if (y < 240) y = anc.foot + 34;          // sát mép trên thì hiện dưới chân
      const pop = age < 200 ? 0.85 + 0.15 * (age / 200) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(x + w / 2, y + h / 2); ctx.scale(pop, pop); ctx.translate(-(x + w / 2), -(y + h / 2));
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(25,15,8,.94)'; rr(x, y, w, h, 14); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = inf.color; ctx.lineWidth = 3; ctx.stroke();
      text(inf.title, x + 15, y + 21, 22, inf.color, 'left', 900);
      inf.lines.forEach((l, i) => text(l.t, x + 15, y + 50 + i * 27, 19, l.c || '#fff', 'left', 700));
      ctx.restore();
    }
  }
  // Số thứ tự các chỗ đứng (khi có người gõ "đổi chỗ"): xanh = trống, vàng = bot, xám = có người
  let spotsShownUntil = 0;
  function drawSpotNumbers(now) {
    if (now > spotsShownUntil) return;
    const a = Math.min(1, (spotsShownUntil - now) / 500);
    const occ = new Map(S.players.map((p) => [p.slot, p]));
    const max = S.settings.maxSlots || 12;
    ctx.save(); ctx.globalAlpha = a;
    (S.settings.spots || []).slice(0, max).forEach((sp, i) => {
      const p = occ.get(i);
      const col = !p ? '#7ae582' : p.isBot ? '#ffd84d' : '#9aa5b1';
      ctx.fillStyle = 'rgba(20,12,6,.85)'; ctx.beginPath(); ctx.arc(sp.x, sp.y + 30, 19, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
      text(String(i + 1), sp.x, sp.y + 31, 20, col, 'center', 900);
    });
    ctx.restore();
  }

  // Thanh lực kéo cá khủng (xanh = người kéo thắng, đỏ = cá thắng)
  const tugMeters = [];
  function drawTugMeters(now) {
    const serverNow = Date.now() - skew;
    for (const m of tugMeters) {
      const { x, by, tg } = m;
      const bw = 250, bh = 24, bx = x - bw / 2;
      const left = Math.max(0, Math.ceil((tg.until - serverNow) / 1000));
      const shake = tg.meter < 30 ? Math.sin(now / 30) * 2 : 0;
      ctx.save(); ctx.globalAlpha = m.alpha; ctx.translate(shake, 0);
      ctx.shadowColor = tg.color || '#fff'; ctx.shadowBlur = 16;
      ctx.fillStyle = 'rgba(20,12,6,.9)'; rr(bx - 4, by - 4, bw + 8, bh + 8, 14); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d7263d'; rr(bx, by, bw, bh, 10); ctx.fill();
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, '#2ec4b6'); g.addColorStop(1, '#7ae582');
      ctx.fillStyle = g; rr(bx, by, Math.max(10, bw * tg.meter / 100), bh, 10); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(bx + bw / 2 - 1.5, by - 3, 3, bh + 6);   // vạch 50%
      text(`💪${tg.helpers}   ${tg.meter}%   😈${tg.saboteurs}`, x, by + bh / 2 + 1, 16, '#fff', 'center', 900, 'rgba(0,0,0,.6)', 4);
      text(`⏱${left}s`, Math.min(W - 30, bx + bw + 30), by + bh / 2 + 1, 18, '#ffd84d', 'center', 900, 'rgba(0,0,0,.7)', 4);
      ctx.restore();
    }
    tugMeters.length = 0;
  }

  // Dòng nhắc cố định khi đang có cá khủng
  function drawTugHint(now) {
    const tugs = S.tugs || [];
    if (!tugs.length) return;
    const t = tugs[tugs.length - 1];
    const left = Math.max(0, Math.ceil((t.until - (Date.now() - skew)) / 1000));
    const s = 1 + Math.sin(now / 160) * 0.03;
    ctx.save(); ctx.translate(W / 2, 268); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(30,110,60,.95)'; rr(-400, -26, 800, 52, 26); ctx.fill();
    ctx.strokeStyle = '#7ae582'; ctx.lineWidth = 3; ctx.stroke();
    text(`🐋 ${clip(t.name, 12)} dính cá khủng! Gõ KÉO giúp · HỤT phá  ⏱${left}s`, 0, 1, 24, '#fff', 'center', 900);
    ctx.restore();
  }
  function drawDebug() {
    drawFishGallery();
    if (!DEBUG) return;
    ctx.save(); ctx.globalAlpha = 0.35; ctx.drawImage(maskCv, 0, 0, W, H); drawMirrored(maskCv); ctx.restore();
    (S.settings.spots || []).forEach((sp, i) => {
      const t = targetOf(i);
      ctx.strokeStyle = '#ff0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(t.x, t.y); ctx.stroke();
      ctx.fillStyle = '#f00'; ctx.beginPath(); ctx.arc(sp.x, sp.y, 10, 0, Math.PI * 2); ctx.fill();
      text(String(i + 1), sp.x, sp.y - 20, 24, '#fff', 'center', 900, '#000', 5);
    });
  }

  // ================= BÃO KHI KÉO CÁ KHỦNG · NGÀY ĐÊM · PHÁO HOA =================
  const fxCfg = () => S.settings.fx || {};
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const storm = { lastT: 0, k: 0, was: false, nextBolt: 0, flash: 0, bolt: null, shake: 0, sx: 0, sy: 0, rainbow: 0 };
  const stormDrops = Array.from({ length: 320 }, () => ({ x: rand(-300, W + 300), y: rand(0, H), v: rand(1300, 2000), l: rand(28, 60) }));
  const stormClouds = Array.from({ length: 10 }, (_, i) => ({ x: i * 130 - 120 + rand(0, 80), y: rand(20, 330), r: rand(190, 320), v: rand(18, 46), s: rand(0.7, 1) }));
  function tugEnt() { const t = (S.tugs || [])[0]; return t && ents.get(t.id); }
  function makeBolt(x0, y0, x1, y1) {
    const n = 16, main = [{ x: x0, y: y0 }];
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      main.push({ x: x0 + (x1 - x0) * t + (i < n ? rand(-50, 50) : 0), y: y0 + (y1 - y0) * t + (i < n ? rand(-12, 12) : 0) });
    }
    const lines = [{ pts: main, w: 1 }];
    for (let b = 0; b < 3; b++) {
      const p = main[2 + Math.floor(Math.random() * (n - 6))];
      const br = [{ x: p.x, y: p.y }];
      let x = p.x, y = p.y; const dir = Math.random() < 0.5 ? -1 : 1;
      for (let j = 0; j < 5; j++) { x += dir * rand(14, 46); y += rand(22, 58); br.push({ x, y }); }
      lines.push({ pts: br, w: 0.45 });
    }
    return lines;
  }
  function strike(now) {
    storm.nextBolt = now + rand(2000, 5000);
    const e = tugEnt();
    let tx, ty;
    if (e && Math.random() < 0.65) { const b = bobberPos(e, now); tx = b.x + rand(-140, 140); ty = b.y + rand(-50, 70); }
    else { const w = inView(randomWater()); tx = w.x; ty = w.y; }
    const top = cam.y - H / (2 * cam.z) - 60;
    storm.bolt = { lines: makeBolt(tx + rand(-220, 220), top, tx, ty), t0: now, x: tx, y: ty };
    storm.flash = 1; storm.shake = 16;
    ripples.push({ x: tx, y: ty, t0: now, big: true });
    splash(tx, ty, 22);
    if (MUSIC && MUSIC.thunder) MUSIC.thunder(rand(0.05, 0.6));
  }
  function updateStorm(dt0, now) {
    // dùng thời gian thật (không giới hạn theo khung hình) để mây kéo tới đúng nhịp cả khi máy chạy chậm
    const dt = storm.lastT ? Math.min(0.5, (now - storm.lastT) / 1000) : dt0;
    storm.lastT = now;
    const on = fxCfg().storm !== false && (S.tugs || []).length > 0;
    if (on) storm.rainbow = Math.min(storm.rainbow, 0.15);   // trời đang bão thì tắt cầu vồng
    storm.k += ((on ? 1 : 0) - storm.k) * Math.min(1, dt * (on ? 1.3 : 0.45));
    if (on && !storm.was) storm.nextBolt = now + 500;   // vừa dính cá khủng: sét đánh ngay
    storm.was = on;
    if (on && storm.k > 0.45 && now > storm.nextBolt) strike(now);
    storm.flash = Math.max(0, storm.flash - dt * 3);
    storm.shake = Math.max(0, storm.shake - dt * 32);
    storm.sx = storm.shake ? rand(-1, 1) * storm.shake : 0;
    storm.sy = storm.shake ? rand(-1, 1) * storm.shake : 0;
    storm.rainbow = Math.max(0, storm.rainbow - dt / 7);
    if (storm.k > 0.2 && Math.random() < storm.k * dt * 30) { const w = inView(randomWater()); ripples.push({ x: w.x, y: w.y, t0: now }); }
  }
  // trong thế giới (theo camera): trời tối, mưa xiên, tia sét
  function drawStormWorld(now, dt) {
    const k = storm.k;
    if (k < 0.01) return;
    ctx.fillStyle = `rgba(8,12,30,${0.45 * k})`; ctx.fillRect(-50, -50, worldW() + 100, H + 100);
    // mưa to, gió thổi xiên
    ctx.save(); ctx.translate(viewOff(), 0);
    ctx.strokeStyle = `rgba(200,220,255,${0.55 * k})`; ctx.lineWidth = 2.2; ctx.beginPath();
    for (const d of stormDrops) {
      d.y += d.v * dt; d.x -= d.v * dt * 0.28;
      if (d.y > H + 40) { d.y = rand(-80, -20); d.x = rand(-100, W + 500); }
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * 0.28, d.y - d.l);
    }
    ctx.stroke(); ctx.restore();
    // tia sét
    const b = storm.bolt;
    if (b) {
      const age = now - b.t0;
      if (age > 420) storm.bolt = null;
      else {
        const a = (age < 60 || (age > 110 && age < 170)) ? 1 : Math.max(0, 1 - age / 420) * 0.6;   // chớp 2 lần
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 220);
        glow.addColorStop(0, `rgba(190,220,255,${0.55 * a})`); glow.addColorStop(1, 'rgba(190,220,255,0)');
        ctx.fillStyle = glow; ctx.fillRect(b.x - 220, b.y - 220, 440, 440);
        for (const ln of b.lines) {
          ctx.beginPath(); ln.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.shadowColor = '#9fd0ff'; ctx.shadowBlur = 30;
          ctx.strokeStyle = `rgba(150,200,255,${0.8 * a})`; ctx.lineWidth = 12 * ln.w; ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 4 * ln.w; ctx.stroke();
        }
        ctx.restore();
      }
    }
  }
  // trên màn hình (không theo camera): mây đen, chớp sáng cả màn, cầu vồng
  function drawStormUI(now, dt) {
    const k = storm.k;
    if (k > 0.01) {
      for (const c of stormClouds) {
        c.x += c.v * dt; if (c.x - c.r > W) c.x = -c.r;
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
        const lit = storm.flash * 60;
        g.addColorStop(0, `rgba(${30 + lit},${34 + lit},${48 + lit},${0.92 * k * c.s})`);
        g.addColorStop(0.65, `rgba(${22 + lit},${26 + lit},${38 + lit},${0.6 * k * c.s})`);
        g.addColorStop(1, 'rgba(20,24,34,0)');
        ctx.fillStyle = g; ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
      }
    }
    if (storm.flash > 0.01) {
      ctx.fillStyle = `rgba(225,238,255,${0.5 * storm.flash * storm.flash})`; ctx.fillRect(0, 0, W, H);
    }
    if (storm.rainbow > 0.01) {
      const a = Math.min(1, storm.rainbow * 3) * 0.55;
      const cols = ['#ff3b3b', '#ff9f1c', '#ffe14d', '#4cd964', '#3ab0ff', '#5856d6', '#b14cff'];
      ctx.save(); ctx.globalAlpha = a; ctx.lineWidth = 22;
      cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(W / 2, 1150, 820 - i * 22, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); });
      ctx.restore();
    }
  }

  // ---- ngày / chiều / đêm (đồng bộ theo giờ máy chủ, mọi màn hình giống nhau) ----
  const fireflies = Array.from({ length: 46 }, () => ({ x: rand(0, W), y: rand(200, H - 300), ph: rand(0, 6.28), sp: rand(0.4, 1.2) }));
  function dayPhase() {
    const cyc = Math.max(2, Number(fxCfg().cycleMin) || 10) * 60000;
    return ((Date.now() - skew) % cyc) / cyc;
  }
  // trả về { dusk: 0..1 (hoàng hôn), night: 0..1 }
  function dayLight() {
    if (fxCfg().dayNight === false) return { dusk: 0, night: 0 };
    const p = dayPhase();
    const ramp = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));
    // 0–0.5 ngày, 0.5–0.62 hoàng hôn, 0.62–0.86 đêm, 0.86–1 bình minh
    const night = p < 0.6 ? 0 : p < 0.66 ? ramp(0.6, 0.66) : p < 0.84 ? 1 : 1 - ramp(0.84, 0.92);
    const dusk = p < 0.5 ? 0 : p < 0.58 ? ramp(0.5, 0.58) : p < 0.66 ? 1 - ramp(0.58, 0.66) : p > 0.88 ? Math.sin(ramp(0.88, 1) * Math.PI) * 0.7 : 0;
    return { dusk, night };
  }
  function drawDayNight(now) {
    const { dusk, night } = dayLight();
    if (dusk > 0.01) { ctx.fillStyle = `rgba(255,120,40,${0.2 * dusk})`; ctx.fillRect(-50, -50, worldW() + 100, H + 100); }
    if (night > 0.01) {
      ctx.fillStyle = `rgba(10,20,60,${0.42 * night})`; ctx.fillRect(-50, -50, worldW() + 100, H + 100);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // đèn lồng ấm quanh mỗi cần thủ
      for (const e of ents.values()) {
        if (e.leaving) continue;
        const c = e.cur || spotOf(e.p.slot);
        const fl = 0.85 + Math.sin(now / 180 + hash(e.p.id)) * 0.08;
        const g = ctx.createRadialGradient(c.x, c.y - 40, 0, c.x, c.y - 40, 150);
        g.addColorStop(0, `rgba(255,170,70,${0.32 * night * fl})`); g.addColorStop(1, 'rgba(255,150,50,0)');
        ctx.fillStyle = g; ctx.fillRect(c.x - 150, c.y - 190, 300, 300);
      }
      // đom đóm
      ctx.translate(viewOff(), 0);
      for (const f of fireflies) {
        f.ph += 0.016 * f.sp;
        const x = f.x + Math.sin(f.ph * 1.3) * 40, y = f.y + Math.cos(f.ph) * 30;
        const a = night * (0.5 + 0.5 * Math.sin(now / 300 + f.ph * 5));
        const g = ctx.createRadialGradient(x, y, 0, x, y, 14);
        g.addColorStop(0, `rgba(220,255,120,${a})`); g.addColorStop(1, 'rgba(200,255,100,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 14, y - 14, 28, 28);
      }
      ctx.restore();
    }
  }

  // ---- cá thỉnh thoảng nhảy vọt khỏi mặt nước ----
  const jumpers = [];
  let nextJump = performance.now() + 4000;
  function drawJumpers(now) {
    if (fxCfg().jumps !== false && now > nextJump) {
      nextJump = now + rand(3500, 9000);
      const w = inView(randomWater());
      const name = pickOne(SWIM_FISH);
      if (fishSprites[name]) {
        jumpers.push({ x: w.x, y: w.y, dir: Math.random() < 0.5 ? -1 : 1, dist: rand(90, 170), hgt: rand(80, 150), t0: now, dur: rand(800, 1100), size: rand(34, 52), f: { name, rarity: 'common', body: '#889' } });
        splash(w.x, w.y, 10); ripples.push({ x: w.x, y: w.y, t0: now });
      }
    }
    for (let i = jumpers.length - 1; i >= 0; i--) {
      const j = jumpers[i]; const k = (now - j.t0) / j.dur;
      if (k >= 1) { const ex = j.x + j.dir * j.dist; splash(ex, j.y, 14); ripples.push({ x: ex, y: j.y, t0: now, big: true }); jumpers.splice(i, 1); continue; }
      const x = j.x + j.dir * j.dist * k, y = j.y - Math.sin(k * Math.PI) * j.hgt;
      const vx = j.dir * j.dist, vy = -Math.cos(k * Math.PI) * Math.PI * j.hgt;
      const th = Math.atan2(vy, vx);
      drawFish(x, y, j.size, j.f, j.dir > 0 ? th : th - Math.PI, 1, j.dir < 0);
    }
  }

  // ---- pháo hoa: cá Sử thi / Huyền thoại, kéo cá khủng thành công, lên cần ----
  const rockets = [], sparks = [];
  function fireworks(n = 5) {
    if (fxCfg().fireworks === false) return;
    const now = performance.now();
    for (let i = 0; i < n; i++) rockets.push({ x: rand(150, W - 150), y: H - 300, ty: rand(320, 900), t0: now + i * rand(180, 420), v: rand(1100, 1500), col: pickOne(['#ff4d6d', '#ffd84d', '#4dd8ff', '#9b5cff', '#7ae582', '#ff9f1c']) });
  }
  function drawFireworks(now, dt) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      if (now < r.t0) continue;
      r.y -= r.v * dt;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(r.x, r.y, 4, 0, Math.PI * 2); ctx.fill();
      if (r.y <= r.ty) {
        rockets.splice(i, 1);
        for (let j = 0; j < 60; j++) {
          const a = (j / 60) * Math.PI * 2, v = rand(220, 480);
          sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now, life: rand(900, 1500), col: Math.random() < 0.2 ? '#fff' : r.col });
        }
        if (MUSIC && MUSIC.pop) MUSIC.pop();
      }
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; const age = now - s.t0;
      if (age > s.life) { sparks.splice(i, 1); continue; }
      s.vx *= 0.985; s.vy = s.vy * 0.985 + 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      ctx.globalAlpha = 1 - age / s.life; ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ================= MÀN THẮNG LỚN (quà) · HŨ VÀNG =================
  const wins = [];          // hàng chờ màn thắng
  const coins = [];         // xu rơi
  const WIN_STYLE = {
    rare: { col: '#4dabff', dur: 4200, coins: 40 },
    epic: { col: '#c77dff', dur: 5200, coins: 80 },
    legendary: { col: '#ffd84d', dur: 6500, coins: 100 },
  };
  function onBigWin(e) {
    wins.push({ ...e, t0: 0 });
    // camera zoom vào người thắng (chen lên đầu hàng)
    camQ.unshift({ id: e.id, t0: performance.now(), kind: 'win', z: 1.7, ms: 5000 });
  }
  function dropCoins(n) {
    const now = performance.now();
    for (let i = 0; i < n; i++) coins.push({ x: rand(0, W), y: rand(-600, -20), vy: rand(500, 900), vx: rand(-60, 60), r: rand(14, 24), sp: rand(4, 10), t0: now });
  }
  function drawCoins(dt) {
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.y += c.vy * dt; c.x += c.vx * dt;
      if (c.y > H + 40) { coins.splice(i, 1); continue; }
      const sx = Math.abs(Math.cos((performance.now() - c.t0) / 1000 * c.sp));   // xu xoay
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(Math.max(0.15, sx), 1);
      ctx.fillStyle = '#f5b400'; ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(0, 0, c.r * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c98a00'; ctx.font = `900 ${c.r}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 1);
      ctx.restore();
    }
  }
  function drawBigWin(now) {
    if (!wins.length) return;
    if (banners.length && banners[0].kind === 'jackpot') return;   // chờ banner nổ hũ xong
    const w = wins[0];
    const f = w.fish, win = f.win || {};
    const st = WIN_STYLE[f.rarity] || WIN_STYLE.rare;
    const col = win.jackpot ? '#ffd84d' : st.col;
    if (!w.t0) {
      w.t0 = now;
      dropCoins(win.jackpot ? 110 : st.coins);
      fireworks(f.rarity === 'legendary' || win.jackpot ? 9 : f.rarity === 'epic' ? 5 : 2);
      if (MUSIC && MUSIC.fanfare) MUSIC.fanfare(f.rarity === 'legendary' || win.jackpot ? 3 : f.rarity === 'epic' ? 2 : 1);
      storm.flash = Math.max(storm.flash, 0.5);
    }
    const dur = win.jackpot ? 7000 : st.dur;
    const age = now - w.t0;
    if (age > dur) { wins.shift(); return; }
    const a = Math.min(1, age / 250, (dur - age) / 450);
    const pop = age < 450 ? 0.4 + 0.6 * Math.sin((age / 450) * Math.PI / 2) * 1.08 : 1 + Math.sin(age / 220) * 0.025;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = 820;
    // tia sáng xoay
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(age / 1400);
    const rg = ctx.createRadialGradient(0, 0, 40, 0, 0, 760);
    rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg; ctx.globalAlpha = a * 0.35;
    for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-70, -760); ctx.lineTo(70, -760); ctx.fill(); }
    ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pop, pop); ctx.translate(-cx, -cy);
    // tiêu đề
    const title = win.label || 'THẮNG!';
    text(title, cx, 420, 120, col, 'center', 900, '#2a1100', 16);
    // avatar thật to + vương miện
    const R = 118;
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 40;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, 640, R + 12, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    drawAvatar({ name: w.name, avatar: w.avatar }, cx, 640, R, '#fff');
    if (f.rarity === 'legendary' || win.jackpot) text('👑', cx, 640 - R - 30, 90, '#fff', 'center', 900);
    text(clip(w.name, 18), cx, 805, 58, '#fff', 'center', 900, '#000', 10);
    // con cá
    drawFish(cx, 960, 210, f, Math.sin(age / 180) * 0.12);
    text(`${f.name} ${f.weight}kg`, cx, 1100, 44, col, 'center', 900, '#000', 8);
    // điểm chạy số
    const shown = Math.round(f.points * Math.min(1, age / 1600));
    text(`+${shown.toLocaleString('vi-VN')} điểm`, cx, 1190, 78, '#ffe066', 'center', 900, '#5a2a00', 12);
    const parts = [];
    if (win.gift && !win.jackpot) parts.push(`🎁 ${win.count > 1 ? win.count + ' ' : ''}${win.gift}`);
    if (win.jackpot) parts.push('💰 NỔ HŨ VÀNG');
    if (win.mult > 1) parts.push(`x${win.mult} điểm`);
    if (win.bonus) parts.push(`+${win.bonus} thưởng hũ`);
    if (f.gold) parts.push('⏰ giờ vàng x2');
    const line = parts.join('  ·  ');
    let fs = 36; ctx.font = `800 ${fs}px ${FONT}`;
    while (fs > 20 && ctx.measureText(line).width > W - 80) { fs--; ctx.font = `800 ${fs}px ${FONT}`; }
    text(line, cx, 1270, fs, '#fff', 'center', 800, '#000', 6);
    ctx.restore();
    ctx.restore();
  }
  // banner nổ hũ (đến trước con cá)
  function onJackpot(e) {
    banners.unshift({ kind: 'jackpot', name: e.name, t0: 0 });
    dropCoins(70); fireworks(6);
    if (MUSIC && MUSIC.fanfare) MUSIC.fanfare(3);
  }

  // ================= VÒNG LẶP =================
  let last = performance.now();
  let frameDt = 0.016;
  // ================= CAMERA =================
  // Có cá khủng: phóng to mượt vào người đang kéo (giữa người và con cá), kéo xong giữ thêm chút rồi lùi ra
  const cam = { x: W / 2, y: H / 2, z: 1, holdUntil: 0, last: null };
  // camCur = người đang được zoom (người mới vào hoặc đi tuần), camQ = hàng chờ người mới vào
  let camCur = null;
  const camQ = [];
  let nextTour = performance.now() + 15000;
  const lastToured = new Map();
  function pickTour(now) {
    const cc = S.settings.cam || {};
    const list = [...ents.values()].filter((e) => !e.leaving && e.p && (now - e.born) > 3000);
    if (!list.length) return null;
    const real = list.filter((e) => !e.p.isBot);
    const bots = list.filter((e) => e.p.isBot);
    const useReal = real.length && (!bots.length || Math.random() * 100 < (cc.realPct ?? 85));
    const pool = useReal ? real : bots;
    // ưu tiên người đang kéo cá, rồi tới người lâu chưa được zoom
    const score = (e) => (fightK(e, now) >= 0 ? 1e12 : 0) - (lastToured.get(e.p.id) || 0) + Math.random() * 5000;
    pool.sort((a, b) => score(b) - score(a));
    return pool[0];
  }
  // Không zoom ai: bản đồ rộng thì lia qua lại giữa 2 nửa ao (nửa nào có người thật được xem lâu hơn)
  let panSide = 0, nextPan = 0;
  function idleX(now) {
    if (!isWide()) return W / 2;
    const cc = S.settings.cam || {};
    const cnt = [0, 0];
    for (const e of ents.values()) {
      if (e.leaving || !e.p) continue;
      const x = (e.cur || spotOf(e.p.slot)).x;
      cnt[x >= W ? 1 : 0] += e.p.isBot ? 1 : 4;
    }
    if (now > nextPan) {
      panSide = 1 - panSide;
      const base = (cc.panSec || 15) * 1000;
      const tot = cnt[0] + cnt[1] || 1;
      nextPan = now + base * (0.5 + cnt[panSide] / tot);   // nửa đông người thật thì ở lâu hơn
    }
    if (!cnt[panSide] && cnt[1 - panSide]) panSide = 1 - panSide;
    return panSide ? W * 1.5 : W / 2;
  }
  function updateCam(dt, now) {
    const zoomLv = (S.settings.tug && S.settings.tug.zoom) || 1;
    const cc = S.settings.cam || {};
    const t = (S.tugs || [])[0];
    let tx = idleX(now), ty = H / 2, tz = 1;
    const e = t && ents.get(t.id);
    // người đang được zoom đã rời ao / hết giờ thì bỏ
    if (camCur && (now > camCur.until || !ents.get(camCur.id) || ents.get(camCur.id).leaving)) {
      camCur = null;
      nextTour = Math.max(nextTour, now + (cc.tourEvery || 20) * 1000);
    }
    if (e && zoomLv > 1.01) {
      if (camCur && camCur.kind === 'tour') camCur = null;   // cá khủng được ưu tiên nhất
      if (camCur && camCur.kind === 'join') camCur.until += dt * 1000;   // người mới vào: chờ kéo xong rồi zoom tiếp
      const p = e.cur || spotOf(e.p.slot);
      const tg = targetOf(e.p.slot);
      const fx = p.x * 0.6 + tg.x * 0.4, fy = (p.y - 70) * 0.6 + tg.y * 0.4;
      // đặt điểm nhìn hơi cao hơn giữa màn hình (phía dưới có bảng xếp hạng che)
      tx = fx; ty = fy + 160 / zoomLv; tz = zoomLv;
      cam.last = { x: tx, y: ty, z: tz };
      cam.holdUntil = now + 2200;
    } else if (now < cam.holdUntil && cam.last) {
      ({ x: tx, y: ty, z: tz } = cam.last);
    } else {
      if ((!camCur || camCur.kind === 'tour') && camQ.length) {
        // có người mới vào: chen ngang lượt đi tuần
        // nhân vật có thể tới chậm hơn sự kiện một chút: chờ tối đa 3 giây
        const qi = camQ.findIndex((q) => ents.get(q.id));
        if (qi >= 0) { const q = camQ.splice(qi, 1)[0]; camCur = { ...q, until: now + q.ms }; }
        for (let i = camQ.length - 1; i >= 0; i--) if (!ents.get(camQ[i].id) && now - camQ[i].t0 > 3000) camQ.splice(i, 1);
      }
      if (!camCur && cc.tour !== false && now > nextTour) {
        const pick = pickTour(now);
        if (pick) {
          camCur = { id: pick.p.id, kind: 'tour', z: cc.tourZoom || 1.5, until: now + (cc.tourSec || 5) * 1000 };
          lastToured.set(pick.p.id, now);
        }
        nextTour = now + (cc.tourEvery || 20) * 1000;
      }
      const ce = camCur && ents.get(camCur.id);
      if (ce && camCur.z > 1.01) {
        const p = ce.cur || spotOf(ce.p.slot);
        tz = camCur.z; tx = p.x; ty = p.y - 70 + 150 / tz;
      }
    }
    const k = Math.min(1, dt * 2.4);
    // lia ngang giữa 2 nửa ao thì chậm, êm hơn
    const kx = tz < 1.01 && cam.z < 1.05 ? Math.min(1, dt * 1.3) : k;
    cam.z += (tz - cam.z) * k; cam.x += (tx - cam.x) * kx; cam.y += (ty - cam.y) * k;
    const hw = W / (2 * cam.z), hh = H / (2 * cam.z);
    cam.x = Math.max(hw, Math.min(worldW() - hw, cam.x));
    cam.y = Math.max(hh, Math.min(H - hh, cam.y));
  }
  function worldView() { const z = cam.z; ctx.setTransform(RS * z, 0, 0, RS * z, RS * (W / 2 - cam.x * z + storm.sx), RS * (H / 2 - cam.y * z + storm.sy)); }
  function uiView() { ctx.setTransform(RS, 0, 0, RS, 0, 0); }
  function drawVignette() {
    const a = Math.min(1, (cam.z - 1) / 0.6) * 0.55;
    if (a < 0.02) return;
    const g = ctx.createRadialGradient(W / 2, H / 2 - 120, H * 0.25, W / 2, H / 2 - 120, H * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    frameDt = dt;
    ctx.imageSmoothingQuality = 'high';
    updateMusic(now);
    last = now;
    const rain = Date.now() - skew < S.rainUntil;
    updateCam(dt, now);
    updateStorm(dt, now);
    worldView();

    // nền
    if (video && video.readyState >= 2 && mapName === video.dataset.map) { ctx.drawImage(video, 0, 0, W, H); drawMirrored(video); }
    else if (mapImg.complete && mapImg.naturalWidth) { ctx.drawImage(mapImg, 0, 0, W, H); drawMirrored(mapImg); }
    else { ctx.fillStyle = '#3d6b4e'; ctx.fillRect(0, 0, worldW(), H); }
    drawWater(now, dt, rain);
    drawRipples(now);
    ctx.save(); ctx.translate(viewOff(), 0);
    drawCloudShadows(dt);
    if (rain) { ctx.fillStyle = 'rgba(15,25,55,.30)'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();

    for (const [id, e] of ents) if (e.leaving && now - e.leaving > 650) ents.delete(id);
    const list = [...ents.values()].sort((a, b) => (a.cur || spotOf(a.p.slot)).y - (b.cur || spotOf(b.p.slot)).y);
    for (const e of list) drawPlayer(e, now);
    drawJumpers(now);
    drawDrops(now, dt);
    drawHearts(now);
    drawFlyers(now);
    ctx.save(); ctx.translate(viewOff(), 0);
    drawAmbient(now, dt);
    if (rain) drawRain(dt);
    ctx.restore();
    drawDayNight(now);
    drawStormWorld(now, dt);

    // giao diện cố định (không zoom theo camera)
    uiView();
    drawStormUI(now, dt);
    drawVignette();
    drawHeader();
    drawJackpot(now);
    drawBoard();
    drawFeed();
    drawHelp();
    drawToasts(now);
    // các bảng gắn với nhân vật: theo camera
    worldView();
    drawTugMeters(now);
    drawSpotNumbers(now);
    drawInfoPanels(now);
    drawDebug();
    uiView();
    drawTugHint(now);
    drawFireworks(now, dt);
    drawBanner(now);
    drawCoins(dt);
    drawBigWin(now);
    drawBreak(now);
    drawSpeakHint(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
