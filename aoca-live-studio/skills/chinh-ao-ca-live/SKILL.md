---
name: chinh-ao-ca-live
description: Tùy chỉnh và sửa lỗi game câu cá TikTok LIVE "Ao Cá Live" (server.js, src/game.js, src/fish.js, public/game.js). Dùng khi người dùng muốn đổi luật chơi, mốc quà/mồi/cần, giao diện bảng, camera, hiệu ứng, giọng đọc, nhạc; hoặc gặp lỗi không kết nối được live, live không có tiếng, lọt tiếng phim, hình mờ, LIVE Studio không nhận link.
---

# Chỉnh & sửa Ao Cá Live

Trả lời bằng **tiếng Việt**, tự làm và tự kiểm tra, ít hỏi lại. Đọc `HUONG-DAN.md` trong dự án trước khi sửa. Sửa xong thì cập nhật luôn phần tương ứng trong `HUONG-DAN.md`.

## Bản đồ mã nguồn
| File | Vai trò |
|---|---|
| `server.js` | express + socket.io, `scanAssets` (tự dò `char-N` và `map*` trong public/assets mỗi 15 giây → `snapshot().assets`), `/admin`, `/tts/:key.mp3`, sự kiện `admin` (settings, kick, catch, sim…), chọn **audio leader** (một màn hình duy nhất phát tiếng; nguồn LIVE Studio được ưu tiên). |
| `src/game.js` | Lớp `Game`, máy chủ quyết định mọi thứ. `DEFAULT_SETTINGS` (cài đặt mặc định), `setSettings` (kiểm tra giới hạn), `onChat`/`handleCommand` (lệnh chat), `onGift`, `onLike`, `onMember`, kéo co (`startTug`, `tugAction`, `endTug`), `tick`, bot (`balance`, `addBot`), `snapshot()` (bỏ key bí mật trước khi gửi xuống màn hình). |
| `src/fish.js` | `FISH`, `RARITY`, `RODS` (cần, `need` = tổng xu), `BAITS` (mồi, `minGift` = giá xu mỗi quà), `GIFT_DEFAULTS` + `applyGiftTiers` (mốc quà sửa trong admin), `snapChance`. |
| `src/tiktok.js` | Kết nối TikTok, quà chỉ tính khi `repeatEnd` (combo), `explainError` dịch lỗi sang tiếng Việt. |
| `src/voice.js`, `src/winvoice.ps1` | Các giọng đọc: google, win-an, eleven, edge, browser (HoaiMy trong Edge). |
| `src/store.js` | Lưu `data/*.json`, có `DATA_DIR` để đổi thư mục dữ liệu. |
| `public/game.js` | Vẽ canvas 1080×1920: nhân vật (`loadChars` theo danh sách server dò, `spriteFor` dùng `p.skin`, cỡ = `charScale`), aura theo phẩm cần (`drawAura`, `AURA_COLOR`), thân cần phát sáng (`drawRodSpirit`), phao sáng theo mồi (`drawBaitGlow`), banner ĐỘT PHÁ (`drawBreak`), bản đồ (`loadMap` theo `settings.map`; `mapWide` = ghép nửa lật gương, `worldW`, `isWater` lật tọa độ, `idleX` cho camera lia, `viewOff` cho lớp trang trí), cần cong, cá, camera (`updateCam`, zoom người mới vào, đi tuần ưu tiên người thật), bảng TOP + bảng CÁCH CHƠI/QUÀ (`drawBoard`, `drawHelp`), bão/ngày đêm/pháo hoa/cá nhảy (`updateStorm`, `drawDayNight`, `fireworks`, `drawJumpers`), `onFx` nhận sự kiện từ server. |
| `public/music.js` | Nhạc nền Web Audio (đàn tranh, trống khi kéo co), tiếng mưa, gió, sấm, pháo hoa. |
| `public/admin.*` | Trang quản lý: mỗi thẻ cài đặt gửi `send('settings', { settings: {...} })`. |

**Thêm một cài đặt mới:** khai báo trong `DEFAULT_SETTINGS` → gộp mặc định trong constructor (`{ ...DEFAULT_SETTINGS.x, ...(this.settings.x || {}) }`) → kiểm tra và kẹp giới hạn trong `setSettings` → thêm thẻ trong `admin.html` + `admin.js` → đọc `S.settings.x` trong `public/game.js`.

## Cách kiểm tra an toàn
- **Không tắt server cổng 3000 của người dùng**, vì có thể họ đang live.
- Chạy bản thử ở cổng khác với dữ liệu tạm: `PORT=3011 DATA_DIR=<thư mục tạm> node server.js`.
- Giả lập người chơi bằng socket.io trong trang game:
  `io().emit('admin', {type:'sim', kind:'chat', name:'Lan', text:'câu'})`.
  Các `kind` khác: `gift` (kèm `diamonds` = xu, `giftName`, `count`), `like`, `follow`, `share`, `member`.
  Ép cá: `{type:'catch', id:'sim_lan', rarity:'legendary'}` (cá huyền thoại sẽ mở kéo co).
- Xem màn hình ở `?full` (độ phân giải đầy đủ), `?debug` (vùng nước + hướng quăng), `?fish` (xem ảnh cá).
- Khung xem trước bị ẩn thì hình chạy rất chậm. Hiệu ứng cần thời gian thật nên dùng `performance.now()`, không đếm theo khung hình.
- `node --check` mọi file JS vừa sửa.

## Lỗi thường gặp
| Triệu chứng | Nguyên nhân / cách xử lý |
|---|---|
| "Failed to retrieve Room ID", "user isn't online" | Kênh chưa phát LIVE (bấm Phát LIVE trước rồi mới Kết nối), hoặc tài khoản đang **riêng tư** (`secret:true`), phải chuyển sang công khai. |
| LIVE Studio không nhận link localhost | Thêm `&game=aoca.live` vào cuối link (LIVE Studio đòi có `tên.miền`). |
| Hình mờ | Dùng nguồn **Liên kết** 1080×1920 thay vì quay cửa sổ. Màn hình tự vẽ theo kích thước thật; `?studio`/`?full` ép độ phân giải đầy đủ. |
| Live không có tiếng | Nguồn Liên kết chưa tích **Bật âm thanh** (trong Bộ trộn âm thanh không có dòng của nó) hoặc dòng đó bị tắt tiếng. Trang quản lý phải báo đang phát ở LIVE Studio. |
| Lọt tiếng phim, nhạc khác | LIVE Studio đang thu âm thanh máy tính: tắt tiếng Loa/Speakers, chỉ lấy tiếng từ nguồn Liên kết. |
| Đọc 2 lần, chồng tiếng | Có nhiều màn hình cùng mở; server chỉ cho một "audio leader" phát. Tắt cửa sổ Edge riêng khi đã dùng nguồn Liên kết. |
| Giọng HoaiMy không có | Chỉ có trong trình duyệt Edge (speechSynthesis). Server tự chuyển sang Google nếu nơi phát tiếng không có giọng đó. |

## Nguyên tắc
- Ảnh gốc của người dùng, không sao chép hình/nhân vật của kênh khác.
- Không tự nhập API key/mật khẩu. Key chỉ ở server, không bao giờ gửi qua `snapshot()`.
- Trước khi chạy thử có ghi vào `data/` thật thì sao lưu, chạy xong khôi phục; tốt nhất dùng `DATA_DIR` tạm.
