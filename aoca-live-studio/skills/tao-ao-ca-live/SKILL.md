---
name: tao-ao-ca-live
description: Tạo và chạy game câu cá tương tác TikTok LIVE "Ao Cá Live" (Node.js + màn hình canvas 1080×1920) từ mẫu có sẵn, rồi đưa vào TikTok LIVE Studio. Dùng khi người dùng muốn làm/cài/dựng game câu cá live TikTok, game tương tác livestream theo bình luận - quà - tim, hoặc nói "tạo ao cá", "làm game câu cá live", "cài ao cá live".
---

# Tạo game Ao Cá Live

Trả lời người dùng bằng **tiếng Việt**. Mẫu game nằm ở `template/` cạnh file này (đã chạy thật trên live).

## Game có gì
- Server Node.js (express + socket.io) nối vào phiên LIVE theo username TikTok bằng `tiktok-live-connector`.
- Màn hình game ở `http://localhost:3000` (canvas dọc 1080×1920), trang quản lý ở `/admin`.
- Người xem bình luận để vào câu; thả tim = câu liên tục; quà TikTok (tính theo **xu**) đổi ra mồi và lên cần; follow/share được Mồi Cám.
- Cá khủng: mọi người gõ "kéo"/"hụt", camera zoom, bão sấm chớp; thắng thì cầu vồng + pháo hoa.
- Bot lấp chỗ trống, người thật vào thì thế chỗ bot. Giọng đọc tiếng Việt, nhạc nền tự tạo, ngày/đêm, lệnh chat (kho mồi, xem cần, đổi chỗ...).
- Chi tiết đầy đủ: `template/HUONG-DAN.md`.

## Các bước tạo dự án mới
1. Hỏi (nếu chưa rõ) thư mục muốn đặt game. Mặc định: `Desktop\ao-ca-live`.
2. Kiểm tra có Node.js 18+ (`node -v`). Chưa có thì bảo người dùng cài bản LTS từ nodejs.org.
3. Chép mẫu và cài thư viện:
   ```
   node "<thư mục skill>/scripts/tao-du-an.js" "<thư mục đích>" --install
   ```
   Script không ghi đè thư mục đã có file.
4. Chạy server: bấm đúp `1-chay-server.bat` (tự mở trang quản lý) hoặc `npm start`. Nếu có công cụ xem trước trình duyệt thì dùng cấu hình `ao-ca` trong `.claude/launch.json`.
5. Trong trang quản lý: nhập **username TikTok** (không cần @) → **Kết nối**. Phải đang phát LIVE thì mới kết nối được.

## Đưa vào TikTok LIVE Studio (nét + chỉ lấy tiếng game)
- Thêm nguồn → **Liên kết** → dán `http://localhost:3000/?studio&game=aoca.live`
  (LIVE Studio đòi link có dạng `tên.miền`, nên phải có `&game=aoca.live`).
- Độ phân giải tùy chỉnh **1080 × 1920**, tích **Bật âm thanh**.
- Trong Bộ trộn âm thanh: **tắt tiếng Loa/Speakers** để phim, nhạc khác trên máy không lọt vào live; dòng của nguồn Liên kết phải hiện và không bị tắt tiếng.
- Trang quản lý phải báo "🔊 … đang phát ở: LIVE Studio". Đã dùng nguồn Liên kết thì tắt cửa sổ game Edge riêng.

## Ảnh nhân vật / bản đồ / cá
- Ảnh nằm ở `public/assets/` (map.webp, char-1..N.webp, ảnh cá). Thêm `char-9.webp`… hoặc `map-2.webp`… là game tự nhận (người xem gõ "nhân vật 9" để chọn; bản đồ chọn trong trang quản lý).
- Ảnh nhân vật nền xanh lá được tự tách nền; cần câu trong ảnh được tự nhận và vẽ lại cho cong được.
- Chỉ dùng ảnh tự vẽ/tự tạo. Không chép hình, nhân vật của kênh khác.

## Bảo mật
- Không tự nhập API key, mật khẩu của người dùng. Người dùng tự dán key (Euler, ElevenLabs) vào trang quản lý; key chỉ lưu ở `data/settings.json` trên máy, không gửi xuống màn hình game.
- Không chép thư mục `data/` của dự án khác sang (có key và bảng xếp hạng riêng).

Muốn chỉnh luật chơi, giao diện, hiệu ứng hoặc sửa lỗi kết nối/âm thanh/hình mờ thì dùng skill **chinh-ao-ca-live**.
