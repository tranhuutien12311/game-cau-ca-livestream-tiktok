// Kết nối phòng live TikTok bằng tiktok-live-connector và chuyển sự kiện vào game
const EventEmitter = require('events');
const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');

// Đổi lỗi tiếng Anh của thư viện sang lời nhắn dễ hiểu
function explainError(msg, username) {
  const m = String(msg || '');
  if (/"secret":\s*true|privateAccount":\s*true/i.test(m)) {
    return { status: 'error', text: `Tài khoản @${username} đang để RIÊNG TƯ nên không đọc được phòng live. Vào TikTok → Hồ sơ → ☰ → Cài đặt và quyền riêng tư → Quyền riêng tư → TẮT "Tài khoản riêng tư", rồi bấm Kết nối lại.` };
  }
  if (/room id|live status|offline|not live|isn't live|LIVE has ended/i.test(m)) {
    return { status: 'offline', text: `Kênh @${username} chưa phát live (hoặc vừa tắt live). Hãy bấm Go LIVE trên TikTok LIVE Studio, game sẽ tự kết nối lại sau 20 giây.` };
  }
  if (/429|rate.?limit|too many/i.test(m)) {
    return { status: 'error', text: 'Bị giới hạn số lần kết nối. Chờ vài phút, hoặc tạo API key miễn phí tại eulerstream.com rồi dán vào ô API key.' };
  }
  if (/not.?found|user_not_found|unique.?id|invalid/i.test(m)) {
    return { status: 'error', text: `Không tìm thấy kênh @${username}. Kiểm tra lại username (phần sau dấu @ trên trang TikTok của bạn).` };
  }
  if (/timeout|ETIMEDOUT|ECONNRESET|ENOTFOUND|network/i.test(m)) {
    return { status: 'error', text: 'Lỗi mạng khi kết nối TikTok. Kiểm tra Internet, game sẽ tự thử lại.' };
  }
  return { status: 'error', text: m };
}

function mapUser(u) {
  if (!u) return null;
  const id = u.uniqueId || u.displayId || u.id || u.userId;
  if (!id) return null;
  const avatar =
    (u.avatarThumb && u.avatarThumb.urlList && u.avatarThumb.urlList[0]) ||
    (u.profilePicture && u.profilePicture.url && u.profilePicture.url[0]) ||
    (u.profilePictureUrl) || '';
  return { id: String(id), name: u.nickname || String(id), avatar };
}

class TikTokBridge extends EventEmitter {
  constructor(game) {
    super();
    this.game = game;
    this.conn = null;
    this.want = false;
    this.username = '';
    this.status = 'disconnected';
    this.detail = '';
    this.retryTimer = null;
    this.stats = { chat: 0, gift: 0, like: 0, follow: 0, share: 0 };
  }

  info() {
    return { status: this.status, detail: this.detail, username: this.username, stats: this.stats };
  }

  setStatus(status, detail = '') {
    this.status = status;
    this.detail = detail;
    console.log(`[TikTok] ${status}${detail ? ' - ' + detail : ''}`);
    this.emit('status', this.info());
  }

  async connect(username, apiKey) {
    username = String(username || '').trim().replace(/^@/, '');
    if (!username) throw new Error('Chưa nhập username TikTok');
    this.disconnect();
    this.want = true;
    this.username = username;
    this.apiKey = apiKey;
    this.stats = { chat: 0, gift: 0, like: 0, follow: 0, share: 0 };
    await this._open();
  }

  async _open() {
    if (!this.want) return;
    clearTimeout(this.retryTimer);
    const options = { processInitialData: false };
    if (this.apiKey) options.signApiKey = this.apiKey;
    let conn;
    try {
      conn = new TikTokLiveConnection(this.username, options);
    } catch (e) {
      this.setStatus('error', e.message);
      return;
    }
    this.conn = conn;
    this._bind(conn);
    this.setStatus('connecting', '@' + this.username);
    try {
      const state = await conn.connect();
      if (this.conn !== conn) return;
      this.setStatus('connected', `@${this.username} (roomId ${state && state.roomId})`);
    } catch (e) {
      if (this.conn !== conn) return;
      // gom cả lỗi của từng nguồn con (trong đó có dữ liệu tài khoản, vd cờ riêng tư)
      const parts = [(e && e.message) || String(e)];
      for (const x of (e && e.config && e.config.requestErrs) || []) parts.push(String(x && x.message));
      const ex = explainError(parts.join(' | '), this.username);
      this.setStatus(ex.status, ex.text);
      this._retry();
    }
  }

  _retry(ms = 20000) {
    if (!this.want) return;
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this._open(), ms);
  }

  _bind(conn) {
    const g = this.game;
    const safe = (fn) => (d) => { try { fn(d); } catch (e) { console.error('[TikTok] lỗi xử lý sự kiện:', e.message); } };

    conn.on(WebcastEvent.CHAT, safe((d) => {
      const u = mapUser(d.user);
      if (!u) return;
      this.stats.chat++;
      g.onChat(u, d.content ?? d.comment ?? '');
    }));

    conn.on(WebcastEvent.GIFT, safe((d) => {
      const gift = d.gift || d.giftDetails || {};
      const type = gift.type ?? d.giftType;
      // Quà dạng combo: chỉ tính khi kết thúc chuỗi
      if (type === 1 && !d.repeatEnd) return;
      const u = mapUser(d.user);
      if (!u) return;
      this.stats.gift++;
      g.onGift(u, {
        giftName: gift.name || d.giftName || 'Quà',
        diamonds: gift.diamondCount ?? d.diamondCount ?? 1,
        count: d.repeatCount || 1,
      });
    }));

    conn.on(WebcastEvent.LIKE, safe((d) => {
      const n = Number(d.count ?? d.likeCount ?? 1) || 1;
      this.stats.like += n;
      g.onLike(mapUser(d.user), n);
    }));

    // Người xem vừa vào phòng live: đọc hướng dẫn cách chơi
    conn.on(WebcastEvent.MEMBER, safe((d) => {
      const u = mapUser(d.user);
      if (!u) return;
      this.stats.member = (this.stats.member || 0) + 1;
      g.onMember(u);
    }));

    conn.on(WebcastEvent.FOLLOW, safe((d) => {
      const u = mapUser(d.user);
      if (!u) return;
      this.stats.follow++;
      g.onFollow(u);
    }));

    conn.on(WebcastEvent.SHARE, safe((d) => {
      const u = mapUser(d.user);
      if (!u) return;
      this.stats.share++;
      g.onShare(u);
    }));

    conn.on(WebcastEvent.STREAM_END, () => {
      this.setStatus('ended', 'Phiên live đã kết thúc. Sẽ thử kết nối lại...');
      this._retry(30000);
    });

    conn.on((ControlEvent && ControlEvent.DISCONNECTED) || 'disconnected', () => {
      if (this.conn !== conn || !this.want) return;
      this.setStatus('reconnecting', 'Mất kết nối, thử lại sau 20s');
      this._retry();
    });

    conn.on((ControlEvent && ControlEvent.ERROR) || 'error', (e) => {
      console.error('[TikTok] error:', (e && (e.info || e.message)) || e);
    });
  }

  disconnect() {
    this.want = false;
    clearTimeout(this.retryTimer);
    const c = this.conn;
    this.conn = null;
    if (c) { try { c.disconnect(); } catch {} }
    if (this.status !== 'disconnected') this.setStatus('disconnected');
  }
}

module.exports = { TikTokBridge };
