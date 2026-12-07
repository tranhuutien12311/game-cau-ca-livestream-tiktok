(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const socket = io();
  let S = null, skew = 0, filter = 'all', settingsLoaded = false, lastRender = 0, renderTimer = null;

  const STATE_LABEL = { arrive: 'Vừa vào', waiting: 'Chờ cá cắn', reeling: 'Đang kéo!', cooldown: 'Mắc mồi' };
  const TT_LABEL = { disconnected: 'Chưa kết nối', connecting: 'Đang kết nối...', connected: 'Đã kết nối', error: 'Lỗi kết nối', reconnecting: 'Đang kết nối lại', ended: 'Live đã kết thúc', offline: 'Kênh chưa live – đang chờ' };

  function send(type, data = {}) {
    return new Promise((resolve) => {
      socket.emit('admin', { type, ...data }, (res) => {
        if (!res || !res.ok) toast((res && res.error) || 'Lỗi');
        resolve(res);
      });
    });
  }
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.style.display = 'block';
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.style.display = 'none'), 3500);
  }
  function ago(ts) {
    const s = Math.max(0, Math.round((Date.now() - skew - ts) / 1000));
    return s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút';
  }
  function avatarHtml(p) {
    if (p.avatar) return `<img class="av" src="${esc(p.avatar)}" referrerpolicy="no-referrer" alt="">`;
    return `<span class="av">${esc(String(p.name || '?').charAt(0).toUpperCase())}</span>`;
  }
  function baitCell(p) {
    const fmt = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const left = (p.baitUntil || 0) - (Date.now() - skew);
    const b = p.baitTier > 0 && left > 0 ? (S.baits || [])[p.baitTier] : null;
    const inv = Object.entries(p.baitInv || {}).filter(([, ms]) => ms > 0)
      .map(([t, ms]) => { const bb = (S.baits || [])[t]; return bb ? `${bb.icon}${fmt(ms)}` : ''; }).join(' ');
    const active = b ? `<span style="color:${b.color}">▶ ${b.icon} ${esc(b.short)}</span> <span class="sub">${fmt(left)}</span>` : '<span class="sub">Không dùng</span>';
    return active + (inv ? `<div class="sub">Kho: ${inv}</div>` : '');
  }
  function typeTag(p) {
    if (p.isBot) return '<span class="tag bot">Bot</span>';
    if (p.sim) return '<span class="tag sim">Giả lập</span>';
    return '<span class="tag real">Người thật</span>';
  }

  // ---------- nhận dữ liệu ----------
  socket.on('state', (s) => {
    S = s; skew = Date.now() - s.now;
    if (!settingsLoaded) { loadSettings(); settingsLoaded = true; }
    syncSliders();
    scheduleRender();
  });
  socket.on('tiktok', (t) => {
    const el = $('ttStatus');
    el.className = 'pill ' + t.status;
    el.textContent = (TT_LABEL[t.status] || t.status) + (t.username ? ' · @' + t.username : '');
    $('ttDetail').textContent = t.detail || '';
    const st = t.stats || {};
    $('ttStats').textContent = t.status === 'connected'
      ? `Đã nhận: ${st.chat || 0} bình luận · ${st.gift || 0} quà · ${st.like || 0} tim · ${st.follow || 0} follow · ${st.share || 0} share`
      : '';
  });
  socket.on('fx', (e) => {
    let msg = null;
    if (e.type === 'join') msg = `➡️ ${e.name} vào ao${e.replaced ? ` (thế chỗ bot ${e.replaced})` : ''}`;
    else if (e.type === 'leave') msg = `⬅️ ${e.name} rời ao (${({ replaced: 'nhường chỗ', idle: 'im lặng lâu', kick: 'bị kick', ban: 'bị cấm', 'bot-out': 'bớt bot', 'bot-rotate': 'bot luân phiên', rotated: 'nhường chỗ người mới' })[e.reason] || e.reason})`;
    else if (e.type === 'catch') msg = `🎣 ${e.name}${e.isBot ? ' [bot]' : ''}: ${e.fish.name} ${e.fish.weight}kg (${e.fish.rarityLabel}) +${e.fish.points}`;
    else if (e.type === 'notice') msg = '📣 ' + e.text;
    else if (e.type === 'chat') msg = `💬 ${e.name}: ${e.text}`;
    else if (e.type === 'rain') msg = '🌧 MƯA CÁ bắt đầu!';
    if (!msg) return;
    const li = document.createElement('li');
    li.innerHTML = `<time>${new Date().toLocaleTimeString('vi-VN')}</time>${esc(msg)}`;
    const log = $('log'); log.prepend(li);
    while (log.children.length > 150) log.lastChild.remove();
  });

  // ---------- hiển thị ----------
  function scheduleRender() {
    const wait = Math.max(0, 700 - (Date.now() - lastRender));
    if (renderTimer) return;
    renderTimer = setTimeout(() => { renderTimer = null; lastRender = Date.now(); render(); }, wait);
  }
  setInterval(scheduleRender, 2000);

  function render() {
    if (!S) return;
    const reals = S.players.filter((p) => !p.isBot).length;
    const bots = S.players.length - reals;
    const free = S.settings.maxSlots - S.players.length;
    $('counts').innerHTML = `<span>👤 Người thật: <b>${reals}</b></span><span>🤖 Bot: <b>${bots}</b></span><span>⬜ Ô trống: <b>${free}</b></span><span>⏳ Chờ: <b>${S.queue.length}</b></span>`;

    const rows = S.players
      .filter((p) => filter === 'all' || (filter === 'bot' ? p.isBot : !p.isBot))
      .sort((a, b) => a.slot - b.slot)
      .map((p) => `
        <tr class="${p.isBot ? 'botrow' : ''}">
          <td>${p.slot + 1}</td>
          <td><div class="who">${avatarHtml(p)}<div>${esc(p.name)}<div class="sub">${p.isBot ? 'bot' : '@' + esc(p.id.replace(/^sim_/, ''))}</div></div></div></td>
          <td>${typeTag(p)}</td>
          <td><b>${p.score}</b></td>
          <td>${p.catches}</td>
          <td><span style="color:${(S.rods || [])[p.rod || 0] ? S.rods[p.rod || 0].color : '#fff'}">${esc(((S.rods || [])[p.rod || 0] || {}).name || 'Cần ' + (p.rod || 0))}</span>${p.isBot ? '' : `<div class="sub">${p.diamonds || 0} xu</div>`}
            <div><button class="btn" data-act="rod" data-d="1" data-lv="${p.rod || 0}" data-id="${esc(p.id)}" title="Nâng cần">⬆</button><button class="btn" data-act="rod" data-d="-1" data-lv="${p.rod || 0}" data-id="${esc(p.id)}" title="Hạ cần">⬇</button></div></td>
          <td>${baitCell(p)}
            <div><select class="baitSel" data-id="${esc(p.id)}">${(S.baits || []).slice(1).map((b, i) => `<option value="${i + 1}">${b.icon} ${esc(b.short)}</option>`).join('')}</select><button class="btn" data-act="bait" data-id="${esc(p.id)}" title="Tặng 5 phút mồi đã chọn">+5′</button><button class="btn" data-act="nobait" data-id="${esc(p.id)}" title="Xóa hết mồi (cả kho)">✖</button></div></td>
          <td>${p.best ? esc(p.best.name) + ' ' + p.best.weight + 'kg' : '-'}</td>
          <td class="st-${p.state}">${STATE_LABEL[p.state] || p.state}${p.pending ? ' · 🎁' + p.pending : ''}</td>
          <td>${p.isBot ? '-' : ago(p.lastActive) + ' trước'}</td>
          <td class="actions">
            <button class="btn" data-act="catch" data-id="${esc(p.id)}" title="Câu ngay 1 con">🎣</button>
            <button class="btn" data-act="catch" data-r="rare" data-id="${esc(p.id)}" title="Cho câu cá Hiếm">🔵</button>
            <button class="btn" data-act="catch" data-r="epic" data-id="${esc(p.id)}" title="Cho câu cá Sử thi">🟣</button>
            <button class="btn" data-act="catch" data-r="legendary" data-id="${esc(p.id)}" title="Cho câu cá Huyền thoại">👑</button>
            <button class="btn" data-act="kick" data-id="${esc(p.id)}" title="Mời ra khỏi ao">Kick</button>
            ${p.isBot ? '' : `<button class="btn danger" data-act="ban" data-id="${esc(p.id)}" title="Cấm vào ao">Cấm</button>`}
          </td>
        </tr>`).join('');
    // đang mở ô chọn mồi thì không vẽ lại bảng (tránh ô chọn bị đóng)
    const busy = document.activeElement && document.activeElement.classList.contains('baitSel');
    // giữ lựa chọn mồi đang chọn khi bảng vẽ lại
    const selKeep = {};
    if (!busy) {
    document.querySelectorAll('.baitSel').forEach((s) => { selKeep[s.dataset.id] = s.value; });
    $('players').innerHTML = rows || '<tr><td colspan="11" class="muted">Chưa có ai trong ao</td></tr>';
    document.querySelectorAll('.baitSel').forEach((s) => { if (selKeep[s.dataset.id]) s.value = selKeep[s.dataset.id]; });
    }

    $('queueInfo').textContent = S.queue.length
      ? 'Hàng chờ: ' + S.queue.map((u) => u.name).join(', ')
      : '';

    $('board').innerHTML = S.board.map((r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><div class="who">${avatarHtml(r)}${esc(r.name)}</div></td>
        <td>${typeTag(r)}</td>
        <td><b>${r.score}</b></td>
        <td>${r.catches}</td>
        <td>${r.best ? esc(r.best.name) + ' ' + r.best.weight + 'kg' : '-'}</td>
      </tr>`).join('') || '<tr><td colspan="6" class="muted">Chưa có dữ liệu</td></tr>';

    $('bannedCard').hidden = !S.banned.length;
    $('banned').innerHTML = S.banned.map((id) => `<button class="btn" data-act="unban" data-id="${esc(id)}">✖ ${esc(id)}</button>`).join('');
  }

  // Dùng pointerdown để nút vẫn bấm được dù bảng vừa được vẽ lại
  document.body.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const id = b.dataset.id;
    const act = b.dataset.act;
    if (act === 'catch') send('catch', { id, rarity: b.dataset.r });
    else if (act === 'kick') send('kick', { id });
    else if (act === 'ban') { if (confirm('Cấm người này vào ao?')) send('ban', { id }); }
    else if (act === 'unban') send('unban', { id });
    else if (act === 'rod') send('setRod', { id, level: Number(b.dataset.lv) + Number(b.dataset.d) });
    else if (act === 'bait') {
      const sel = [...document.querySelectorAll('.baitSel')].find((s) => s.dataset.id === id);
      send('giveBait', { id, tier: sel ? Number(sel.value) : 1, minutes: 5 });
    }
    else if (act === 'nobait') send('clearBait', { id });
  });

  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach((x) => x.classList.remove('active'));
    c.classList.add('active'); filter = c.dataset.f; render();
  }));

  // ---------- cài đặt ----------
  function loadSettings() {
    const s = S.settings;
    $('ttUser').value = s.tiktokUser || '';
    $('ttKey').placeholder = s.hasApiKey ? 'Đã lưu key (nhập để thay)' : 'Để trống nếu chưa có';
    $('title').value = s.title;
    $('joinKeyword').value = s.joinKeyword || '';
    $('likeGoal').value = s.likeGoal;
    $('rainSeconds').value = s.rainSeconds;
    $('idleMinutes').value = s.idleMinutes;
    $('likeSeconds').value = s.likeSeconds;
    $('likeMaxSeconds').value = s.likeMaxSeconds;
    $('botChat').checked = s.botChat;
    $('showBotsOnBoard').checked = s.showBotsOnBoard;
    $('tugEnabled').checked = s.tugEnabled !== false;
  }
  let sliding = false;
  function syncSliders() {
    if (sliding) return;
    $('botCount').value = S.settings.botCount; $('botVal').textContent = S.settings.botCount;
    $('maxSlots').max = (S.settings.spots || []).length || 16;
    $('botCount').max = (S.settings.spots || []).length || 16;
    $('maxSlots').value = S.settings.maxSlots; $('slotVal').textContent = S.settings.maxSlots;
  }
  for (const id of ['botCount', 'maxSlots']) {
    const el = $(id);
    el.addEventListener('input', () => { sliding = true; $(id === 'botCount' ? 'botVal' : 'slotVal').textContent = el.value; });
    el.addEventListener('change', async () => { await send('settings', { settings: { [id]: Number(el.value) } }); sliding = false; });
  }
  // ---------- link cho LIVE Studio ----------
  // LIVE Studio chỉ nhận link có dạng "tên.đuôi", nên gắn thêm &game=aoca.live (game bỏ qua tham số này)
  $('studioLink').value = `${location.protocol}//${location.host}/?studio&game=aoca.live`;
  $('btnCopyLink').onclick = async () => {
    try { await navigator.clipboard.writeText($('studioLink').value); toastOk('Đã sao chép link'); }
    catch { $('studioLink').select(); document.execCommand('copy'); toastOk('Đã sao chép link'); }
  };
  socket.on('audioLeader', (l) => {
    $('audioWhere').textContent = l ? `🔊 Nhạc & giọng đọc đang phát ở: ${l.kind}` : '🔇 Chưa có nơi nào phát tiếng (chưa mở game / chưa thêm nguồn Liên kết).';
  });

  // ---------- tặng quà là thắng ----------
  const WIN_NUM = ['rare', 'rareMult', 'epic', 'epicMult', 'legend', 'legendMult', 'jackpotGoal', 'goldSec', 'jackpotBonus'];
  let winLoaded = false;
  socket.on('state', () => {
    const w = S.settings && S.settings.win;
    if (!w || winLoaded) return;
    $('win_enabled').checked = w.enabled !== false;
    $('win_jackpot').checked = w.jackpot !== false;
    WIN_NUM.forEach((k) => { $('win_' + k).value = w[k]; });
    winLoaded = true;
  });
  const saveWin = async () => {
    const win = { enabled: $('win_enabled').checked, jackpot: $('win_jackpot').checked };
    WIN_NUM.forEach((k) => { win[k] = Number($('win_' + k).value); });
    const r = await send('settings', { settings: { win } });
    if (r && r.ok) { winLoaded = false; toastOk('Đã lưu'); }
  };
  $('btnWinSave').onclick = saveWin;
  $('win_enabled').onchange = saveWin;
  $('win_jackpot').onchange = saveWin;
  $('btnWinDefault').onclick = async () => { await send('settings', { settings: { win: { reset: true } } }); winLoaded = false; };

  // ---------- hiệu ứng ----------
  let fxLoaded = false;
  socket.on('state', () => {
    const f = S.settings && S.settings.fx;
    if (!f || fxLoaded) return;
    ['storm', 'dayNight', 'fireworks', 'jumps', 'aura'].forEach((k) => { $('fx_' + k).checked = f[k] !== false; });
    $('fx_cycleMin').value = f.cycleMin;
    fxLoaded = true;
  });
  ['storm', 'dayNight', 'fireworks', 'jumps', 'aura'].forEach((k) => {
    $('fx_' + k).onchange = () => send('settings', { settings: { fx: { [k]: $('fx_' + k).checked } } });
  });
  $('fx_cycleMin').onchange = () => send('settings', { settings: { fx: { cycleMin: Number($('fx_cycleMin').value) } } });

  // ---------- camera tự zoom ----------
  const CAM_NUM = ['joinZoom', 'joinSec', 'tourEvery', 'tourSec', 'tourZoom', 'realPct'];
  let camLoaded = false;
  socket.on('state', () => {
    const c = S.settings && S.settings.cam;
    if (!c || camLoaded) return;
    $('cam_join').checked = c.join !== false;
    $('cam_tour').checked = c.tour !== false;
    CAM_NUM.forEach((k) => { $('cam_' + k).value = c[k]; });
    camLoaded = true;
  });
  const saveCam = async (extra = {}) => {
    const cam = { join: $('cam_join').checked, tour: $('cam_tour').checked, ...extra };
    CAM_NUM.forEach((k) => { cam[k] = Number($('cam_' + k).value); });
    const r = await send('settings', { settings: { cam } });
    if (r && r.ok) { camLoaded = false; toastOk('Đã lưu camera'); }
  };
  $('btnCamSave').onclick = () => saveCam();
  $('cam_join').onchange = () => saveCam();
  $('cam_tour').onchange = () => saveCam();
  $('btnCamDefault').onclick = async () => { await send('settings', { settings: { cam: { reset: true } } }); camLoaded = false; };

  // ---------- mốc quà TikTok -> mồi / cần ----------
  let giftLoaded = false;
  socket.on('state', () => {
    const gt = S.settings && S.settings.giftTiers;
    if (!gt || giftLoaded || !S.rods || !S.baits) return;
    const row = (kind, i, t, label) => `<div class="row wrap gtrow" data-kind="${kind}" data-i="${i}">
      <input class="gt-icon" value="${esc(t.icon || '')}" style="width:56px" title="Biểu tượng">
      <input class="gt-gift" value="${esc(t.gift || '')}" style="width:150px" title="Tên quà">
      <input class="gt-coins" type="number" min="1" value="${t.coins}" style="width:90px" title="Giá (xu)"> xu → <b>${esc(label)}</b></div>`;
    $('giftTiers').innerHTML = '<h3>🪱 Mồi (tính theo từng món quà)</h3>'
      + gt.baits.map((t, i) => { const b = S.baits[i + 2] || {}; return row('baits', i, t, `${b.name} ${b.minutes} phút`); }).join('')
      + '<h3>🎣 Cần (tích tổng xu)</h3>'
      + gt.rods.map((t, i) => row('rods', i, t, (S.rods[i + 1] || {}).name)).join('');
    giftLoaded = true;
    // đổi số xu thì xóa tên quà cũ: bấm Lưu là server tự điền tên quà TikTok đúng giá
    document.querySelectorAll('.gtrow .gt-coins').forEach((el) => el.addEventListener('change', () => {
      const r = el.closest('.gtrow'); r.querySelector('.gt-gift').value = ''; r.querySelector('.gt-icon').value = '';
      r.querySelector('.gt-gift').placeholder = 'tự điền khi Lưu';
    }));
  });
  $('btnGiftSave').onclick = async () => {
    const out = { rods: [], baits: [] };
    document.querySelectorAll('.gtrow').forEach((el) => {
      out[el.dataset.kind][Number(el.dataset.i)] = {
        icon: el.querySelector('.gt-icon').value.trim(),
        gift: el.querySelector('.gt-gift').value.trim(),
        coins: Number(el.querySelector('.gt-coins').value),
      };
    });
    const r = await send('settings', { settings: { giftTiers: out } });
    if (r && r.ok) { toastOk('Đã lưu mốc quà'); giftLoaded = false; }
  };
  $('btnGiftReset').onclick = async () => { await send('settings', { settings: { giftTiers: { reset: true } } }); giftLoaded = false; };

  // ---------- hướng dẫn cách chơi ----------
  let guideLoaded = false;
  socket.on('state', () => {
    const g = S.settings.guide;
    if (!g || guideLoaded) return;
    $('guideEnabled').checked = !!g.enabled;
    $('guideCooldown').value = g.cooldown;
    $('guideEvery').value = g.every;
    $('guideLines').value = (g.lines || []).join('\n');
    guideLoaded = true;
  });
  const saveGuide = () => send('settings', { settings: { guide: {
    enabled: $('guideEnabled').checked, cooldown: Number($('guideCooldown').value), every: Number($('guideEvery').value),
    lines: $('guideLines').value.split('\n').map((l) => l.trim()).filter(Boolean),
  } } });
  $('guideEnabled').onchange = saveGuide;
  $('btnGuideSave').onclick = async () => { const r = await saveGuide(); if (r && r.ok) toastOk('Đã lưu hướng dẫn'); };
  $('btnGuideTest').onclick = async () => { await saveGuide(); send('guideTest'); };
  $('btnGuideReset').onclick = async () => { await send('settings', { settings: { guide: { resetLines: true } } }); guideLoaded = false; };

  // ---------- nhạc nền ----------
  let musicLoaded = false;
  const setMusic = (patch) => send('settings', { settings: { music: patch } });
  socket.on('state', () => {
    const mu = S.settings.music || {};
    if (!musicLoaded) {
      $('musicEnabled').checked = mu.enabled !== false;
      $('musicAmbience').checked = mu.ambience !== false;
      $('musicVolume').value = mu.volume == null ? 0.35 : mu.volume;
      musicLoaded = true;
    }
    $('musicVolVal').textContent = Math.round($('musicVolume').value * 100) + '%';
  });
  $('musicEnabled').onchange = () => setMusic({ enabled: $('musicEnabled').checked });
  $('musicAmbience').onchange = () => setMusic({ ambience: $('musicAmbience').checked });
  $('musicVolume').oninput = () => { $('musicVolVal').textContent = Math.round($('musicVolume').value * 100) + '%'; };
  $('musicVolume').onchange = () => setMusic({ volume: Number($('musicVolume').value) });

  // ---------- cá khủng ----------
  const TUG_KEYS = ['cooldown', 'helperBonus', 'pullStep', 'missStep', 'epicSec', 'legendSec', 'epicPull', 'legendPull', 'zoom'];
  const TUG_DEFAULT = { cooldown: 120, helperBonus: 10, pullStep: 7, missStep: 7, epicSec: 12, legendSec: 16, epicPull: 2.5, legendPull: 3.5, zoom: 1.6, bots: false };
  let tugLoaded = false;
  function loadTug(t) {
    TUG_KEYS.forEach((k) => { $('tug_' + k).value = t[k]; });
    $('tugBots').checked = !!t.bots;
  }
  function renderTugStatus() {
    if (!S) return;
    const now = Date.now() - skew;
    const active = (S.tugs || [])[0];
    let msg;
    if (!S.settings.tugEnabled) msg = '⏸ Đang tắt.';
    else if (active) msg = `🎣 Đang kéo co: ${active.name} – lực kéo ${active.meter}%`;
    else if (S.tugReadyAt > now) msg = `😴 Đang nghỉ, còn ${Math.ceil((S.tugReadyAt - now) / 1000)} giây nữa mới có thể có cá khủng.`;
    else msg = '✅ Sẵn sàng: người tiếp theo dính cá Sử thi/Huyền thoại sẽ mở kéo co.';
    $('tugStatus').textContent = msg;
  }
  socket.on('state', () => {
    if (!tugLoaded && S.settings.tug) { loadTug(S.settings.tug); tugLoaded = true; }
    renderTugStatus();
  });
  setInterval(renderTugStatus, 1000);
  $('btnTugSave').onclick = async () => {
    const tug = { bots: $('tugBots').checked };
    TUG_KEYS.forEach((k) => { tug[k] = Number($('tug_' + k).value); });
    const r = await send('settings', { settings: { tug } });
    if (r && r.ok) { tugLoaded = false; toastOk('Đã lưu cài đặt cá khủng'); }
  };
  $('btnTugDefault').onclick = () => { loadTug(TUG_DEFAULT); };
  $('tugBots').onchange = () => send('settings', { settings: { tug: { bots: $('tugBots').checked } } });

  for (const id of ['botChat', 'showBotsOnBoard', 'tugEnabled']) {
    $(id).addEventListener('change', () => send('settings', { settings: { [id]: $(id).checked } }));
  }
  $('btnSave').onclick = async () => {
    const r = await send('settings', { settings: {
      title: $('title').value, joinKeyword: $('joinKeyword').value,
      likeGoal: Number($('likeGoal').value), rainSeconds: Number($('rainSeconds').value), idleMinutes: Number($('idleMinutes').value),
      likeSeconds: Number($('likeSeconds').value), likeMaxSeconds: Number($('likeMaxSeconds').value),
    } });
    if (r && r.ok) { settingsLoaded = false; toastOk('Đã lưu cài đặt'); }
  };
  function toastOk(msg) { const t = $('toast'); t.style.background = 'var(--ok)'; toast(msg); setTimeout(() => (t.style.background = ''), 3600); }
  $('btnRain').onclick = () => send('rain');
  $('btnClearBots').onclick = () => send('clearBots');
  $('btnResetBoard').onclick = () => { if (confirm('Xóa toàn bộ bảng xếp hạng?')) send('resetBoard'); };

  $('btnConnect').onclick = () => {
    const key = $('ttKey').value.trim();
    send('connect', { username: $('ttUser').value.trim(), ...(key ? { apiKey: key } : {}) });
    $('ttKey').value = '';
  };
  $('btnDisconnect').onclick = () => send('disconnect');

  // ---------- giọng đọc ----------
  let voiceList = [];
  function setTts(patch) { return send('settings', { settings: { tts: patch } }); }
  function renderVoices() {
    const sel = $('ttsVoice');
    const cur = (S && S.settings.tts && S.settings.tts.voice) || '';
    sel.innerHTML = '<option value="">Tự chọn (ưu tiên giọng HoaiMy)</option>'
      + voiceList.map((v) => {
        const g = /HoaiMy|Google|Female|Linh|Mai/i.test(v.name) ? '👩 Nữ · ' : /NamMinh|Microsoft An\b|Male/i.test(v.name) ? '👨 Nam · ' : '';
        return `<option value="${esc(v.name)}">${g}${esc(v.name)}</option>`;
      }).join('');
    sel.value = voiceList.some((v) => v.name === cur) ? cur : '';
    $('ttsVoiceInfo').textContent = voiceList.length
      ? `Tìm thấy ${voiceList.length} giọng tiếng Việt trên cửa sổ game. Giọng "Online" (Hoài My, Nam Minh) chỉ có khi mở game bằng Edge – phải để cửa sổ đó mở lúc live.`
      : 'Chưa thấy giọng tiếng Việt. Hãy mở màn hình game bằng file 2-mo-man-hinh-game.bat (trình duyệt Edge) và để cửa sổ đó mở.';
  }
  socket.on('voices', (list) => { voiceList = list || []; renderVoices(); });
  let ttsLoaded = false;
  function syncTts() {
    const t = S.settings.tts || {};
    if (!ttsLoaded) {
      $('ttsEnabled').checked = !!t.enabled;
      $('ttsEngine').value = t.engine || 'google';
      $('browserVoiceBox').hidden = $('ttsEngine').value !== 'browser';
      $('elevenBox').hidden = $('ttsEngine').value !== 'eleven';
      $('elevenVoice').value = t.elevenVoice || '';
      $('ttsRate').value = t.rate; $('ttsVolume').value = t.volume; $('ttsPitch').value = t.pitch || 1;
      $('ttsKeepPitch').checked = t.keepPitch !== false;
      document.querySelectorAll('[data-tts]').forEach((c) => { c.checked = !!t[c.dataset.tts]; });
      renderVoices();
      ttsLoaded = true;
    }
    $('ttsRateVal').textContent = Number($('ttsRate').value).toFixed(2) + 'x';
    $('ttsVolVal').textContent = Math.round($('ttsVolume').value * 100) + '%';
    $('ttsPitchVal').textContent = Number($('ttsPitch').value).toFixed(2);
  }
  $('ttsPitch').oninput = () => syncTts();
  $('ttsKeepPitch').onchange = () => setTts({ keepPitch: $('ttsKeepPitch').checked });
  // trang so sánh giọng đổi cài đặt thì nạp lại ô chọn
  socket.on('state', () => {
    const t = S.settings.tts || {};
    if (document.activeElement !== $('ttsEngine') && $('ttsEngine').value !== (t.engine || 'google')) { ttsLoaded = false; syncTts(); }
  });
  $('ttsPitch').onchange = () => setTts({ pitch: Number($('ttsPitch').value) });
  socket.on('state', () => syncTts());
  $('ttsEnabled').onchange = () => setTts({ enabled: $('ttsEnabled').checked });
  // Câu vừa đọc xong bằng giọng nào
  socket.on('ttsPlayed', (r) => {
    $('ttsPlayedInfo').textContent = `${r.ok ? '✅' : '❌'} Vừa đọc bằng: ${r.voice} – "${r.text}"`;
  });

  // ElevenLabs (giọng Adam)
  function renderEleven() {
    const t = (S && S.settings.tts) || {};
    $('elevenKey').placeholder = t.hasElevenKey ? '•••••••• đã lưu key (dán key mới để thay)' : 'Dán API key (elevenlabs.io → Developers → API Keys)';
    if (!$('elevenInfo').dataset.err) $('elevenInfo').textContent = t.hasElevenKey ? '✅ Đã có API key.' : '⚠️ Chưa có API key, đang đọc bằng chị Google.';
  }
  socket.on('state', renderEleven);
  socket.on('ttsStatus', (st) => {
    if (st.wanted !== 'eleven') return;
    const el = $('elevenInfo');
    if (st.elevenError) { el.dataset.err = 1; el.textContent = '❌ ' + st.elevenError + ' → đang tạm đọc bằng chị Google.'; }
    else if (st.used === 'eleven') { el.dataset.err = ''; el.textContent = '✅ Đang đọc bằng giọng Adam (ElevenLabs).'; }
  });
  $('btnElevenSave').onclick = async () => {
    const key = $('elevenKey').value.trim();
    const patch = { engine: 'eleven', elevenVoice: $('elevenVoice').value.trim() };
    if (key) patch.elevenKey = key;
    $('elevenInfo').dataset.err = '';
    const r = await setTts(patch);
    $('elevenKey').value = '';
    if (r && r.ok) send('testVoice', { text: 'Xin chào cả nhà, đây là giọng Adam của ao câu cá!' });
  };
  $('btnElevenClear').onclick = () => { if (confirm('Xóa API key ElevenLabs đã lưu?')) setTts({ clearElevenKey: true, engine: 'google' }).then(() => { ttsLoaded = false; }); };

  $('ttsEngine').onchange = async () => {
    $('browserVoiceBox').hidden = $('ttsEngine').value !== 'browser';
    $('elevenBox').hidden = $('ttsEngine').value !== 'eleven';
    if ($('ttsEngine').value === 'eleven' && !(S.settings.tts || {}).hasElevenKey) { $('elevenKey').focus(); return; }   // chờ nhập key
    await setTts({ engine: $('ttsEngine').value });
    send('testVoice', { text: 'Xin chào cả nhà, đây là giọng đọc mới của ao câu cá!' });
  };
  $('ttsVoice').onchange = () => setTts({ voice: $('ttsVoice').value });
  $('ttsRate').oninput = $('ttsVolume').oninput = () => syncTts();
  $('ttsRate').onchange = () => setTts({ rate: Number($('ttsRate').value) });
  $('ttsVolume').onchange = () => setTts({ volume: Number($('ttsVolume').value) });
  document.querySelectorAll('[data-tts]').forEach((c) => { c.onchange = () => setTts({ [c.dataset.tts]: c.checked }); });
  $('btnTtsTest').onclick = () => send('testVoice', { text: $('ttsTestText').value.trim() });

  // ---------- điểm đứng câu ----------
  const spotCv = $('spotCv'), sctx = spotCv.getContext('2d');
  const SK = 270 / 1080;
  const mapImg = new Image(); mapImg.onload = drawSpots;
  let curMap = '';
  // ---------- bản đồ, cỡ nhân vật, danh sách nhân vật ----------
  let assetsKey = '', scaleSliding = false;
  socket.on('state', () => {
    const s = S.settings || {};
    const m = s.map || 'map.webp';
    if (m !== curMap) { curMap = m; mapImg.src = '/assets/' + m; }
    const a = S.assets || { chars: [], charFiles: [], maps: [] };
    const k = JSON.stringify(a) + m;
    if (k !== assetsKey) {
      assetsKey = k;
      const maps = a.maps.length ? a.maps : ['map.webp'];
      $('mapSel').innerHTML = maps.map((f) => `<option value="${f}"${f === m ? ' selected' : ''}>${f}</option>`).join('');
      $('charCount').textContent = a.chars.length;
      $('charList').innerHTML = a.chars.map((n, i) => `<figure><img src="/assets/${a.charFiles[i]}" alt=""><figcaption>số ${n}</figcaption></figure>`).join('');
    }
    if (!scaleSliding) { $('charScale').value = s.charScale || 100; $('charScaleVal').textContent = s.charScale || 100; }
    $('skinCmd').checked = s.skinCmd !== false;
    $('mapWide').checked = s.mapWide !== false;
    if (document.activeElement !== $('panSec')) $('panSec').value = (s.cam && s.cam.panSec) || 15;
  });
  $('mapSel').onchange = () => send('settings', { settings: { map: $('mapSel').value } });
  $('charScale').addEventListener('input', () => { scaleSliding = true; $('charScaleVal').textContent = $('charScale').value; });
  $('charScale').addEventListener('change', async () => { await send('settings', { settings: { charScale: Number($('charScale').value) } }); scaleSliding = false; });
  $('mapWide').onchange = () => send('settings', { settings: { mapWide: $('mapWide').checked } });
  $('panSec').onchange = () => send('settings', { settings: { cam: { panSec: Number($('panSec').value) } } });
  $('skinCmd').onchange = () => send('settings', { settings: { skinCmd: $('skinCmd').checked } });
  // Tự rải điểm: tìm chỗ đất sát mép nước (giống cách màn hình game dò nước), cách nhau đủ xa
  function autoSpots(target) {
    if (!mapImg.naturalWidth) return 0;
    const W = 270, H = 480, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(mapImg, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    const px4 = (px, py) => { const i = (py * W + px) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    // đất = tông nóng (cát, gỗ, đất) hoặc xanh lá cây; nước = tông lạnh (xanh/xám xanh, b >= r)
    const land = (px, py) => {
      if (px < 0 || py < 0 || px >= W || py >= H) return false;
      const [r, g, b] = px4(px, py);
      return r > b + 15 || (g > b + 18 && g > r);
    };
    const cool = (px, py) => {
      if (px < 0 || py < 0 || px >= W || py >= H) return false;
      const [r, g, b] = px4(px, py);
      return !land(px, py) && b >= r + 4;
    };
    const solid = (px, py) => { let n = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) n += land(px + dx, py + dy); return n >= 44; };
    const wetRun = (px, py) => { let n = 0; for (let k = 0; k < 5; k++) n += cool(px + k, py) + cool(px + k, py - 1); return n >= 8; };
    const cands = [];
    // y 260–1540: tránh tiêu đề phía trên và 2 bảng TOP / CÁCH CHƠI phía dưới
    for (let py = 65; py < 385; py += 3) for (let px = 12; px < 258; px += 3) {
      if (!solid(px, py)) continue;
      let ok = false;
      for (const dir of [1, -1]) for (let k = 4; k <= 14 && !ok; k++) if (wetRun(dir > 0 ? px + k : px - k - 4, py)) ok = true;
      if (ok) cands.push({ x: px * 4, y: py * 4 });
    }
    if (wide()) for (const p of [...cands]) cands.push({ x: 2160 - p.x, y: p.y });   // nửa phải lật gương
    // trộn để rải đều cả bản đồ
    for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
    let added = 0;
    for (const minD of [130, 110, 95, 80]) {
      for (const p of cands) {
        if (spots.length >= target) break;
        if (spots.every((q) => Math.hypot(q.x - p.x, (q.y - p.y) * 1.3) >= minD)) { spots.push(p); added++; }
      }
    }
    return added;
  }
  $('btnSpotAuto').onclick = () => {
    if (!spots) return;
    const n = Math.max(2, Math.min(40, Number($('spotAutoN').value) || 30));
    const added = autoSpots(n);
    spotsDirty = true; drawSpots();
    toastOk(added ? `Đã rải thêm ${added} điểm. Xem lại rồi bấm Lưu điểm đứng` : 'Không tìm thêm được chỗ nào (thử bản đồ khác hoặc tự bấm đúp thêm)');
  };
  let spots = null, spotsDirty = false, dragIdx = -1;
  function loadSpots() { spots = (S.settings.spots || []).map((p) => ({ ...p })); spotsDirty = false; drawSpots(); }
  const wide = () => !!(S && S.settings && S.settings.mapWide);
  const worldW = () => (wide() ? 2160 : 1080);
  function drawSpots() {
    const cw = wide() ? 540 : 270;
    if (spotCv.width !== cw) spotCv.width = cw;
    sctx.clearRect(0, 0, cw, 480);
    if (mapImg.complete && mapImg.naturalWidth) {
      sctx.drawImage(mapImg, 0, 0, 270, 480);
      if (wide()) {   // nửa phải = bản đồ lật gương
        sctx.save(); sctx.translate(540, 0); sctx.scale(-1, 1); sctx.drawImage(mapImg, 0, 0, 270, 480); sctx.restore();
        sctx.strokeStyle = 'rgba(255,255,255,.35)'; sctx.setLineDash([6, 6]); sctx.beginPath(); sctx.moveTo(270, 0); sctx.lineTo(270, 480); sctx.stroke(); sctx.setLineDash([]);
      }
    }
    if (!spots) return;
    const used = new Map((S ? S.players : []).map((p) => [p.slot, p]));
    spots.forEach((p, i) => {
      const x = p.x * SK, y = p.y * SK;
      const pl = used.get(i);
      sctx.fillStyle = i >= S.settings.maxSlots ? '#888' : pl ? (pl.isBot ? '#8b95a5' : '#30c48d') : '#e5484d';
      sctx.beginPath(); sctx.arc(x, y, 8, 0, Math.PI * 2); sctx.fill();
      sctx.lineWidth = 2; sctx.strokeStyle = '#fff'; sctx.stroke();
      sctx.fillStyle = '#fff'; sctx.font = 'bold 10px Segoe UI'; sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
      sctx.fillText(String(i + 1), x, y + 0.5);
    });
    $('spotInfo').textContent = `${spots.length} điểm (đang dùng ${Math.min(S.settings.maxSlots, spots.length)}).`
      + (spotsDirty ? ' Chưa lưu!' : '') + ' Đỏ: trống · Xanh: người thật · Xám: bot';
  }
  function spotAt(ev) {
    const r = spotCv.getBoundingClientRect();
    const x = (ev.clientX - r.left) * (spotCv.width / r.width), y = (ev.clientY - r.top) * (480 / r.height);
    let idx = -1, bd = 14;
    spots.forEach((p, i) => { const d = Math.hypot(p.x * SK - x, p.y * SK - y); if (d < bd) { bd = d; idx = i; } });
    return { idx, x: Math.round(x / SK), y: Math.round(y / SK) };
  }
  spotCv.addEventListener('pointerdown', (ev) => {
    if (!spots) return;
    const h = spotAt(ev);
    if (h.idx >= 0) { dragIdx = h.idx; spotCv.setPointerCapture(ev.pointerId); spotCv.style.cursor = 'grabbing'; }
  });
  spotCv.addEventListener('pointermove', (ev) => {
    if (dragIdx < 0) return;
    const h = spotAt(ev);
    spots[dragIdx] = { x: Math.max(0, Math.min(worldW(), h.x)), y: Math.max(0, Math.min(1920, h.y)) };
    spotsDirty = true; drawSpots();
  });
  spotCv.addEventListener('pointerup', () => { dragIdx = -1; spotCv.style.cursor = 'grab'; });
  spotCv.addEventListener('dblclick', (ev) => {
    const h = spotAt(ev);
    if (h.idx >= 0) { if (spots.length > 2) spots.splice(h.idx, 1); }
    else if (spots.length < 40) spots.push({ x: h.x, y: h.y });
    spotsDirty = true; drawSpots();
  });
  $('btnSpotSave').onclick = async () => {
    const r = await send('settings', { settings: { spots, maxSlots: spots.length } });   // lưu xong dùng hết các điểm
    if (r && r.ok) { spotsDirty = false; toastOk('Đã lưu điểm đứng'); }
  };
  $('btnSpotUndo').onclick = loadSpots;
  $('btnSpotReset').onclick = () => { if (confirm('Khôi phục điểm đứng mặc định?')) send('settings', { settings: { resetSpots: true } }).then(() => setTimeout(loadSpots, 300)); };
  socket.on('state', () => { if (!spots || !spotsDirty) { if (!spots || JSON.stringify(spots) !== JSON.stringify(S.settings.spots)) loadSpots(); else drawSpots(); } });

  // ---------- giả lập ----------
  const FAKE = ['Hoàng Anh', 'Minh Thư', 'Gia Bảo', 'Quốc Việt', 'Thu Hà', 'Đức Anh', 'Khánh Linh', 'Văn Toàn', 'Bảo Ngọc', 'Tuấn Kiệt', 'Hồng Nhung', 'Phương Vy'];
  const randName = () => FAKE[Math.floor(Math.random() * FAKE.length)] + ' ' + Math.floor(Math.random() * 90 + 10);
  $('btnRandName').onclick = () => ($('simName').value = randName());
  $('simName').value = randName();
  document.querySelectorAll('[data-sim]').forEach((b) => b.addEventListener('click', () => {
    send('sim', {
      kind: b.dataset.sim, name: $('simName').value,
      giftName: b.dataset.g, diamonds: b.dataset.d, count: b.dataset.c || (b.dataset.sim === 'like' ? 50 : 1),
      text: b.dataset.text || 'câu',
    });
  }));
  const sendCmd = () => {
    const text = $('simCmd').value.trim();
    if (!text) return;
    send('sim', { kind: 'chat', name: $('simName').value, text });
  };
  $('btnSimCmd').onclick = sendCmd;
  $('simCmd').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') sendCmd(); });
  $('btnSimWave').onclick = () => {
    for (let i = 0; i < 5; i++) setTimeout(() => send('sim', { kind: 'chat', name: randName(), text: 'câu với' }), i * 600);
  };
})();
