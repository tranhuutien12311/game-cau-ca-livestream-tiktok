# Prompt làm ảnh bằng MuseAI (không bắt buộc)

Game đã tự làm bản đồ rộng gấp đôi (ghép nửa lật gương), nên **không cần làm ảnh mới**. Các prompt dưới đây chỉ dùng khi muốn thêm nhân vật hoặc đổi bản đồ cho khác đi.

## Nhân vật mới
Mỗi lần 1 nhân vật. Lưu vào `public/assets/` với tên `char-9.webp`, `char-10.webp`… Khoảng 15 giây sau game tự nhận; người xem gõ `nhân vật 9` để chọn.

Thay phần trong ngoặc vuông bằng mô tả nhân vật (viết tiếng Anh):

```
Full body chibi cartoon character standing and fishing, side view facing RIGHT, holding a long thin fishing rod with both hands, the rod pointing up and to the right, the whole rod visible. [a girl in a red ao dai wearing a conical hat]. Cute hand-painted watercolor style matching a cozy Vietnamese countryside fishing game. Plain solid pure green background #00FF00, no shadow on the ground, no other objects, no text. Character centered, feet visible at the bottom, square image.
```

Gợi ý mô tả: `an old man with a white beard in a brown shirt`, `a boy in a tank top and pith helmet`, `a girl with pigtails in a yellow raincoat`.

## Bản đồ khác (9:16, 1080×1920)
Lưu tên bắt đầu bằng `map`, ví dụ `map-2.webp`, rồi chọn trong trang quản lý → **📍 Bản đồ, chỗ đứng & nhân vật**.

```
Top-down 2D cartoon game map, vertical 9:16, 1080x1920. A wide calm river with gentle curves flowing from top to bottom across the whole image, occupying about 45% of the area, with clear light-blue water. Both riverbanks have many small wooden fishing docks and flat sandy spots (about 16 evenly spaced along both banks, each dock sticking out into the water). Lush bamboo, palm trees, rocks, lily pads, small flowers at the outer edges only. Leave the top 230 px and bottom 330 px simple (grass and trees, no docks) because UI panels cover them. Soft warm daylight, cozy hand-painted watercolor style, bright saturated colors. No people, no animals, no text, no logo, no UI.
```

Nước phải có **màu xanh** thì game mới tự dò được vùng nước.
