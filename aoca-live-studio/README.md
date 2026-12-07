# Ao Cá Live Studio (plugin Claude)

Plugin gói game câu cá tương tác TikTok LIVE thành 2 skill:

| Skill | Dùng khi |
|---|---|
| `tao-ao-ca-live` | Tạo dự án game mới từ mẫu (`skills/tao-ao-ca-live/template`), cài thư viện, chạy, đưa vào TikTok LIVE Studio. |
| `chinh-ao-ca-live` | Đổi luật chơi, mốc quà, giao diện, camera, hiệu ứng; sửa lỗi kết nối, âm thanh, hình mờ. |

## Cài đặt
- **Claude Code (dòng lệnh):**
  ```
  claude plugin marketplace add "<đường dẫn tới thư mục aoca-live-studio>"
  claude plugin install aoca-live-studio@aoca-live-local
  ```
- **Chỉ dùng skill (không cần plugin):** chép 2 thư mục trong `skills/` vào `%USERPROFILE%\.claude\skills\`.

## Gửi cho người khác
Nén cả thư mục `aoca-live-studio` thành .zip. Không có dữ liệu riêng (`data/`), key hay `node_modules` trong gói.
