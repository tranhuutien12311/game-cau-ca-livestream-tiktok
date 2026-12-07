# 🎣 Game câu cá cho livestream TikTok (Ao Cá Live)

Game câu cá tương tác dành cho **TikTok LIVE**: người xem bình luận để vào ao câu, thả tim để câu liên tục, tặng quà để nhận mồi xịn và lên cần. Chạy trên máy bằng Node.js, đưa vào **TikTok LIVE Studio** bằng nguồn *Liên kết* (khung dọc 1080×1920).

## Có gì
- Bình luận `câu` để vào ao. Bot lấp chỗ trống, người thật vào thì thế chỗ bot.
- Quà TikTok (tính theo xu) đổi ra mồi và cần theo phẩm cấp: Phàm → Linh → Huyền → Địa → Thiên → Thần. Cần phát linh quang, lên cần có hiệu ứng **ĐỘT PHÁ**.
- "Tặng quà là THẮNG": quà đạt mốc thì chắc chắn ra cá hiếm, nhân điểm; hũ vàng cả phòng, giờ vàng.
- Cá khủng: cả phòng gõ `kéo` / `hụt`, có bão sấm chớp và camera zoom.
- Bản đồ rộng gấp đôi, camera tự lia; zoom vào người mới vào; bảng xếp hạng và bảng đại gia.
- Giọng đọc tiếng Việt, nhạc nền tự tạo, ngày/đêm, pháo hoa.
- Trang quản lý `/admin` để chỉnh mọi thứ.

## Chạy
```
npm install
npm start
```
Hoặc bấm đúp `1-chay-server.bat`. Màn hình game: `http://localhost:3000`, trang quản lý: `http://localhost:3000/admin`.

Hướng dẫn đầy đủ (cài vào LIVE Studio, lệnh chat, mốc quà…): [HUONG-DAN.md](HUONG-DAN.md).

## Thư mục
| Thư mục | Nội dung |
|---|---|
| `server.js`, `src/` | Server, luật chơi, kết nối TikTok, giọng đọc |
| `public/` | Màn hình game (canvas), trang quản lý, ảnh dùng trong game |
| `anh-goc/` | Ảnh nhân vật gốc (tự tạo bằng MuseAI) |
| `aoca-live-studio/` | Plugin Claude Code để dựng và chỉnh game |

Ảnh trong game là ảnh tự tạo. Dữ liệu riêng (`data/`: key, bảng xếp hạng) không có trong repo.
