# 🎣 Ao Cá Live — Game câu cá tương tác TikTok LIVE

## Cách hoạt động
```
Người xem TikTok ──(bình luận/quà/tim/follow)──► server.js (Node.js, tiktok-live-connector)
                                                     │ Socket.IO
                        ┌────────────────────────────┴───────────────┐
              http://localhost:3000                    http://localhost:3000/admin
              (màn hình game 9:16)                     (trang quản lý, chỉ bạn xem)
                        │
          TikTok LIVE Studio bắt cửa sổ ──► phát lên TikTok
```

## Chạy hằng ngày
1. Bấm đúp **`1-chay-server.bat`**. Trang quản lý tự mở. **Không tắt** cửa sổ đen này khi đang live.
2. Bấm đúp **`2-mo-man-hinh-game.bat`**. Một cửa sổ riêng hiện màn hình game.
3. Ở trang quản lý: nhập **username TikTok** của bạn, rồi bấm **Kết nối**. Nên bấm sau khi đã bắt đầu live.
   - Nếu đã lưu username, lần sau server sẽ tự kết nối và tự thử lại khi bị rớt.

## Cài đặt trong TikTok LIVE Studio (làm 1 lần)
1. Mở LIVE Studio, chọn khung **dọc (Portrait)**.
2. **Thêm nguồn (Add Source)** → **Cửa sổ / Window capture** → chọn cửa sổ **"Ao Cá Live"**.
3. Kéo cho nguồn vừa khít khung. Nếu bị viền thì chuột phải → cắt (crop), hoặc kéo to cửa sổ game.
4. Bấm **Go LIVE**, rồi quay lại trang quản lý bấm **Kết nối**.

> Mẹo: **đừng thu nhỏ (minimize)** cửa sổ game, vì Windows sẽ ngừng vẽ cửa sổ đó. Để nó bị cửa sổ khác che thì không sao.

## Trang quản lý (`/admin`)
| Phần | Chức năng |
|---|---|
| **Bot mồi** | Kéo thanh *Số bot muốn thả*. Bot vào/ra từng con cho tự nhiên, tự câu cá, thỉnh thoảng nói chuyện, khoảng 3–9 phút thì đổi bot mới. |
| | Khi người thật vào mà **hết chỗ**, họ **thế chỗ một bot**. Người thật rời đi thì bot tự lấp lại. |
| | Hết bot mà vẫn đủ chỗ thì người im lặng lâu nhất (trên 1 phút) nhường chỗ. Nếu không có ai như vậy, người mới vào **hàng chờ**. |
| **Người chơi** | Danh sách mọi người trên màn hình, có nhãn *Người thật / Bot / Giả lập*. Nút 🎣 câu ngay, 🔵 cá hiếm, 🟣 sử thi, 👑 huyền thoại (dùng để tạo không khí), **Kick**, **Cấm**. |
| **Cài đặt** | Tên game, từ khóa vào câu, số tim để Mưa cá, thời gian Mưa cá, số phút im lặng thì rời ao. |
| **Giả lập** | Test khi chưa live: bình luận, quà, tim, follow, share, 5 người vào cùng lúc. |
| **Bảng xếp hạng** | Chỉ hiện người **đang ở trong ao** (cả bảng TOP CẦN THỦ lẫn 👑 TOP ĐẠI GIA). Ai im quá *Số phút rời ao* (mặc định 5) thì bị cho rời ao và mất tên trên bảng. Điểm, cần, xu vẫn lưu trong `data/leaderboard.json`: vào lại là hiện lại điểm cũ. Nút *Reset bảng* xóa hết điểm đã lưu. |

## Tặng quà là THẮNG 🏆 (kéo người xem tặng quà to hơn)
- Quà tính theo **tổng xu của 1 lần tặng** (combo cộng dồn: Hoa hồng x10 = 10 xu). Đạt mốc thì lần câu tới **chắc chắn** ra cá hiếm, **không đứt dây**, được **nhân điểm**:

  | Tổng xu | Kết quả | Màn hình |
  |---|---|---|
  | từ 5 xu | 🔵 Cá Hiếm, x2 điểm | THẮNG! |
  | từ 20 xu | 🟣 Cá Sử thi, x2 điểm | THẮNG LỚN! |
  | từ 99 xu (Mũ) | 🟡 Cá Huyền thoại, x3 điểm | SIÊU THẮNG! |
- Màn THẮNG: tối nền, tia sáng xoay, **avatar người tặng thật to**, con cá, điểm chạy số, xu vàng rơi, pháo hoa, kèn chiến thắng, camera zoom vào người đó, giọng đọc chúc mừng.
- 💰 **Hũ vàng** (thanh dưới thanh tim): mọi quà của cả phòng góp xu vào hũ (mặc định 300 xu). Ai tặng món làm đầy hũ thì **NỔ HŨ**: cá huyền thoại + 1000 điểm thưởng; cả ao được **Giờ vàng x2 điểm** 60 giây + Mưa cá.
- 👑 **Vua ao cá**: người tặng nhiều xu nhất đội vương miện trên đầu nhân vật. Bảng TOP xen kẽ trang **👑 TOP ĐẠI GIA** (tổng xu đã tặng).
- Bảng cách chơi có trang **🏆 TẶNG QUÀ LÀ THẮNG** ghi rõ các mốc.
- Chỉnh mốc xu, hệ số nhân, hũ vàng ở trang quản lý → thẻ **🏆 Tặng quà là THẮNG**.

## Hiệu ứng cho đỡ nhàm ✨
- ⛈ **Bão khi kéo cá khủng**: trời tối dần, mây đen kéo tới, mưa xiên, gió hú, sấm chớp đánh xuống gần con cá (rung màn hình + tiếng sấm). Kéo thành công thì trời quang, hiện **cầu vồng + pháo hoa**.
- 🌗 **Ngày đêm**: mặc định 10 phút một vòng: ngày → hoàng hôn cam → đêm (đèn lồng quanh cần thủ, đom đóm) → bình minh. Mọi màn hình cùng giờ.
- 🎆 **Pháo hoa** khi câu được cá Sử thi / Huyền thoại, lên cần, kéo cá khủng thành công.
- 🐟 **Cá nhảy** vọt khỏi mặt nước vài giây một lần.
- Bật/tắt từng cái và chỉnh độ dài vòng ngày đêm ở trang quản lý → thẻ **✨ Hiệu ứng cho đỡ nhàm**.

## Camera tự zoom 🎥
- **Người thật vào chơi** (bình luận vào ao): camera zoom vào nhân vật đó khoảng 4 giây, hiện avatar thật to kèm chữ "👋 Chào mừng!". Nhiều người vào cùng lúc thì zoom lần lượt (giữ tối đa 4 người mới nhất).
- **Đi tuần**: cứ khoảng 20 giây camera zoom vào một người chơi trong 5 giây. 85% lượt chọn người thật (ưu tiên người đang kéo cá, rồi tới người lâu chưa được zoom), còn lại mới tới bot.
- Thứ tự ưu tiên: cá khủng → người mới vào → đi tuần.
- Avatar TikTok trên bảng tên nhân vật đã to hơn, có viền trắng.
- Chỉnh trong trang quản lý → thẻ **🎥 Camera tự zoom** (bật/tắt, độ zoom, số giây, % ưu tiên người thật).

## Đọc hướng dẫn cách chơi 📖
- Có người **vào phòng live** thì giọng đọc chào tên họ kèm hướng dẫn, ví dụ: "Chào mừng Lan Anh đến ao câu! Gõ câu để vào câu cá, thả tim để câu liên tục nhé!"
- Mỗi lần đọc cách nhau ít nhất 30 giây. Nhiều người vào cùng lúc thì gộp tên: "Chào Minh, Tuấn và 2 bạn nữa!"
- Không ai vào thì cứ 5 phút nhắc hướng dẫn cho "cả nhà" một lần.
- Trang quản lý → **📖 Hướng dẫn cách chơi**:
  - Bật/tắt, chỉnh khoảng cách giữa 2 lần đọc và chu kỳ nhắc.
  - **Sửa các câu** (mỗi dòng 1 câu, đọc lần lượt). `{name}` là tên người vào, `{kw}` là lệnh vào câu.
  - Có nút **Đọc thử**, và nút giả lập **👋 Vào live** trong mục Giả lập.

## Lệnh cho người xem ⌨️ (gõ có dấu hay không dấu đều được)
| Lệnh | Tác dụng |
|---|---|
| `câu` | Vào ao / cá cắn sớm hơn |
| `kéo` / `hụt` | Phụ kéo / phá khi có cá khủng |
| `kho mồi` | Xem các loại mồi đang có, còn bao lâu, đang dùng loại nào |
| `dùng tôm`, `dùng hắc ma`, `dùng long châu`, `dùng 3`… | Chọn mồi trong kho để dùng |
| `bỏ mồi` | Cất mồi vào kho, tạm không dùng (thời gian mồi không bị trừ) |
| `xem cần` | Cần đang dùng: may mắn, độ bền, tỉ lệ đứt dây, còn bao nhiêu xu lên cần tiếp theo |
| `nhân vật 3` / `nhân vật` | Đổi sang nhân vật số 3 (gõ không số = nhân vật kế tiếp). Lưu lại, lần sau vào vẫn giữ. Tắt được trong trang quản lý |
| `đổi chỗ` / `đổi chỗ 5` | Sang chỗ trống hoặc chỗ của bot (không lấy chỗ người thật). Mỗi 8 giây 1 lần, đang kéo cá thì chưa đổi được |
| `điểm` | Điểm, hạng, số cá, cá to nhất |
| `top` | Top 5 cần thủ |
| `lệnh` | Danh sách lệnh |

- Kết quả hiện thành bảng nhỏ trên đầu nhân vật trong 7 giây (sát mép trên thì hiện dưới chân).
- Gõ `đổi chỗ` thì số thứ tự các chỗ đứng hiện lên 8 giây: xanh = trống, vàng = bot, xám = có người.
- **Kho mồi:**
  - Quà cho mồi gì thì cất mồi đó vào kho.
  - Chỉ mồi đang dùng mới bị trừ thời gian. Nhận mồi xịn hơn thì tự dùng mồi xịn.
  - Mồi đang dùng hết thì tự lấy mồi tốt nhất còn trong kho.
  - Rời ao thì mồi đang dùng được cất lại vào kho, không mất thời gian lúc vắng mặt.
- Trang quản lý → Giả lập có ô **gõ lệnh thử**. Cột **Mồi** hiện cả mồi đang dùng lẫn mồi trong kho.

## Cá khủng: gõ "kéo" / "hụt" 🐋
- Khi ai đó dính cá **Sử thi** hoặc **Huyền thoại**, màn hình hiện "CÁ KHỦNG!" và thanh **lực kéo** trên đầu người câu.
- Người xem bình luận **"kéo"**: nhân vật của họ chạy sang đứng sau người câu để phụ, lực kéo **+7%**. Chính người câu gõ "kéo" thì được **+10%**.
- Bình luận **"hụt"**: lực kéo **−7%**.
- Cá giằng liên tục làm tụt lực kéo. Cần càng xịn thì lực kéo lúc bắt đầu càng cao.
- Thời gian kéo: cá Sử thi 12 giây, cá Huyền thoại 16 giây.
- Kết quả:
  - Lực kéo **đầy 100%**, hoặc hết giờ mà **từ 50% trở lên**: kéo được cá. Mỗi người phụ kéo được thêm 10% điểm của con cá.
  - Lực kéo **về 0%**, hoặc hết giờ mà dưới 50%: **đứt dây**. Mỗi người gõ "hụt" được +10 điểm.
- Bot cũng nhảy vào phụ kéo (thỉnh thoảng phá) cho vui.
- **Khoảng nghỉ:** sau mỗi lần cá khủng có thời gian nghỉ, mặc định 120 giây. Mỗi lúc chỉ có 1 cá khủng. Mặc định bot không tự dính cá khủng nhưng vẫn phụ kéo. Trong lúc nghỉ, cá Sử thi/Huyền thoại được câu như cá hiếm bình thường, có thể đứt dây.
- Trang quản lý → **🐋 Cá khủng (kéo co)**:
  - Bật/tắt tính năng, cho phép bot được tự dính cá khủng.
  - Chỉnh: thời gian nghỉ, % mỗi lần gõ "kéo" và "hụt", thời gian kéo, sức giằng của cá, % điểm thưởng cho người phụ kéo.
  - Dòng trạng thái cho biết đang kéo co, đang nghỉ (còn bao nhiêu giây) hay sẵn sàng.
- Cá do admin ép (nút 👑) luôn mở kéo co ngay, bỏ qua khoảng nghỉ, để tiện test.
- **🎥 Camera zoom:** lúc kéo co, camera phóng to mượt vào người kéo và con cá (mặc định 1,6 lần), viền màn hình tối dần. Kéo xong giữ thêm khoảng 2 giây cho thấy kết quả rồi lùi ra. Tiêu đề, bảng xếp hạng, thông báo không bị phóng. Chỉnh ở ô "Zoom camera" (1 = tắt).

## Cần cong & cá dưới nước
- Cây cần trong ảnh nhân vật được tự xóa và vẽ lại bằng code. Cần **cong** khi cá giằng (càng khủng càng cong), bật ngược khi quăng câu hoặc đứt dây.
- Cá dưới sông, cá đang giằng câu, cá thoát khi đứt dây đều dùng **ảnh cá thật**.

## Thả tim = câu liên tục ❤️
- Mỗi tim cộng **0,6 giây** "câu liên tục" cho chính người thả, tối đa dồn **30 giây**. Chỉnh được trong trang quản lý → Cài đặt game.
- Trong lúc câu liên tục: cá cắn sau 1–2,5 giây, câu xong quăng lại ngay. Người xem cứ thả tim đều tay là nhân vật câu không nghỉ.
- Trên đầu nhân vật có ô **❤️ 12s** đếm ngược, và tim bay lên mỗi lần thả tim.
- Tim vẫn cộng vào thanh **Mưa cá** như cũ.

## Mồi câu 🪱 (tính theo thời gian)
| Mồi | Cách nhận | Thời gian | May mắn | Cá cắn nhanh hơn |
|---|---|---|---|---|
| 🌾 Mồi Linh Cám (Linh phẩm) | Follow / Share | 3 phút | +0,8 | 10% |
| 🦐 Mồi Huyết Tôm (Huyền phẩm) | 🌹 Hoa hồng (1 xu), quà 1–4 xu | 1 phút mỗi quà | +1,5 | 15% |
| 🦗 Mồi Lôi Dế (Địa phẩm) | 🫰 Bắn tim (5 xu), quà 5–19 xu | 3 phút mỗi quà | +2,5 | 20% |
| 🔮 Hắc Ma Đan (Thiên phẩm) | 🧴 Nước hoa (20 xu), quà 20–99 xu | 5 phút mỗi quà | +3,5 | 30% |
| 🐉 Thần Long Châu (Thần phẩm) | 🫶 Thả tim (100 xu), quà từ 100 xu | 10 phút mỗi quà | +5 | 40% |

- Tính theo **giá xu** của quà TikTok (quà khác tên mà cùng giá cũng được). Tên quà chỉ là mốc ghi lên màn hình.
- Ví dụ: Hoa hồng x10 thì được Mồi Tôm 10 phút.
- Cách cộng dồn:
  - Nhận thêm mồi cùng loại thì cộng dồn thời gian.
  - Nhận mồi xịn hơn thì đổi sang mồi mới, thời gian còn lại của mồi cũ quy đổi một nửa sang mồi mới.
  - Nhận mồi kém hơn thì cộng một nửa thời gian vào mồi đang dùng.
  - Tối đa 3 tiếng.
- Trên đầu nhân vật có ô báo mồi đếm ngược, ví dụ **🖤 Hắc Ma 4:59**. Còn dưới 30 giây thì ô này nhấp nháy.
- Mồi được lưu lại. Người xem ra rồi vào lại, nếu mồi còn hạn thì vẫn giữ.
- Trang quản lý → bảng người chơi → cột **Mồi**: chọn loại mồi rồi bấm **+5′** để tặng 5 phút, hoặc **✖** để bỏ mồi.
- Đổi quà mốc / giá xu: trang quản lý → thẻ **🎁 Quà TikTok → Mồi & Cần**. Đổi số phút hay độ may mắn thì sửa `BAITS` trong `src/fish.js`.

## Cần câu & đứt dây 🎣
- Mỗi người xem tích **tổng xu** từ quà để lên cần. Tặng 1 món đúng quà mốc là lên ngay, hoặc tích đủ xu từ nhiều quà nhỏ. Cần được lưu lại, lần sau người đó vào vẫn giữ cấp cần.

  | Cấp | Cần | Tổng quà | Đứt dây: Hiếm / Sử thi / Huyền thoại |
  |---|---|---|---|
  | 0 | Phàm Trúc Cần · Phàm phẩm | mặc định | 41% / 68% / 85% |
  | 1 | Thanh Mộc Cần · Linh phẩm | 🍩 Bánh vòng — 30 xu | 23% / 50% / 77% |
  | 2 | Lôi Văn Cần · Huyền phẩm | 🤠 Mũ và ria mép — 99 xu | 5% / 32% / 59% |
  | 3 | Hàn Băng Cần · Địa phẩm | 💗 Tim — 199 xu | 3% / 14% / 41% |
  | 4 | Xích Kim Cần · Thiên phẩm | 💐 5 Bó hoa — 500 xu | 3% / 3% / 23% |
  | 5 | Cửu Long Thần Cần · Thần phẩm | 🌌 Thiên hà — 1000 xu | 3% / 3% / 5% |
- **Cần & mồi kiểu tu tiên (phẩm cấp):** Phàm → Linh → Huyền → Địa → Thiên → Thần. Mỗi phẩm một nguyên tố, nhìn là biết (tắt ở thẻ ✨ Hiệu ứng):

  | Cần | Linh quang quanh người | Thân cần | Huy hiệu |
  |---|---|---|---|
  | Thanh Mộc Cần · Linh phẩm | vòng xanh lá dưới chân | phát sáng xanh lá | 🌿 |
  | Lôi Văn Cần · Huyền phẩm | + vòng phù văn xoay, tia sét | sáng xanh dương, chớp điện dọc thân, tua ngọc ở cán | ⚡ |
  | Hàn Băng Cần · Địa phẩm | + cột băng quang, hạt kim cương bay lên | sáng xanh băng, linh khí chạy dọc thân | ❄ |
  | Xích Kim Cần · Thiên phẩm | + hỏa diễm vàng bốc quanh người | sáng vàng, linh châu ở đầu cần | 🔥 |
  | Cửu Long Thần Cần · Thần phẩm | + lửa cầu vồng, 3 long châu bay vòng | đổi màu cầu vồng, linh châu lớn | 🐉 |
- **Lên cần = ĐỘT PHÁ:** cột sáng từ trời rọi xuống người đó + banner lớn giữa màn hình "⚡ ĐỘT PHÁ ⚡ · Nhận [tên cần] · 【phẩm】", giọng đọc chúc mừng.
- **Phao theo mồi:** mồi đang dùng càng cao phẩm thì phao càng sáng, vòng sóng linh khí lan ra càng nhiều (Huyết Tôm đỏ, Lôi Dế xanh điện, Hắc Ma Đan tím có hạt bay lên, Thần Long Châu vàng).
- Cần càng xịn thì càng dễ ra cá hiếm (cộng may mắn) và dây càng bền. Cá thường không bao giờ đứt dây.
- Ra cá hiếm hay không vẫn tùy may mắn. Quà và mồi chỉ làm tăng cơ hội.
- Cá do admin ép (nút 🔵🟣👑) không bao giờ đứt dây.
- Trang quản lý → bảng người chơi → cột **Cần** có nút ⬆/⬇ để nâng/hạ cần bằng tay.
- Đổi quà mốc / giá xu ở thẻ **🎁 Quà TikTok → Mồi & Cần** trong trang quản lý. Đổi độ bền thì sửa `RODS` và `snapChance` trong `src/fish.js`.
- Bảng trên là **mặc định**. Mốc đang dùng là mốc chỉnh trong trang quản lý (thẻ 🎁). Tên quà theo đúng bảng quà TikTok Việt Nam (Hoa hồng 1, Bắn tim 5, Cỏ bốn lá 10, Hoan hô! 15, Nước hoa 20, Bánh vòng 30, Mũ và ria mép 99, Thả tim 100, Bó hoa 100, Tim 199, Thiên hà 1000). Đổi số xu rồi **để trống ô tên quà**, bấm Lưu là game tự điền tên quà đúng giá.
- Giá xu của quà có thể khác theo khu vực hoặc bị TikTok đổi. Nếu thấy lệch, sửa lại số xu trong thẻ trên.

## Đưa game vào LIVE Studio cho NÉT (khuyên dùng) 📺
LIVE Studio có sẵn nguồn **"Liên kết"** (trình duyệt bên trong LIVE Studio). Nguồn này dựng game đúng **1080×1920**, nét hoàn toàn, không cần cửa sổ game hay OBS.
1. LIVE Studio → **Thêm nguồn** → **Liên kết** → dán `http://localhost:3000/?studio&game=aoca.live` (trang quản lý có nút **Sao chép**).
   - Phải giữ đuôi `&game=aoca.live`: LIVE Studio chỉ nhận link có dạng "tên.đuôi", nên `localhost` trơn bị báo "Hãy nhập URL chính xác".
2. **Độ phân giải tùy chỉnh**: rộng **1080**, cao **1920**.
3. Tích **Bật âm thanh** để có nhạc và giọng đọc.
4. Kéo nguồn cho khít khung dọc. Xóa nguồn quay cửa sổ cũ.
- Chỉ 1 nơi phát tiếng, ưu tiên nguồn Liên kết. Nếu vẫn mở cửa sổ game bằng file `.bat` thì cửa sổ đó tự im lặng, không bị tiếng đôi. Trang quản lý ghi rõ tiếng đang phát ở đâu.
- Chế độ `?studio` không hiện dòng "Bấm vào màn hình", vì không ai bấm được vào bên trong LIVE Studio.

## Hình nét trên live (cách cũ: quay cửa sổ) 📺
- Màn hình máy là 1920×1080, nên cửa sổ game cao tối đa khoảng 1040 điểm ảnh. LIVE Studio phải phóng to khoảng 1,8 lần để ra khung 1080×1920, nên hình hơi mềm. Windows không cho cửa sổ cao hơn màn hình.
- Game đã vẽ đúng bằng kích thước cửa sổ để nét nhất có thể. Hãy mở bằng `2-mo-man-hinh-game.bat` (cửa sổ cao hết màn hình, không thanh địa chỉ), đừng dùng tab trình duyệt thường.
- **Muốn nét hoàn toàn (đủ 1080×1920):** dùng OBS Studio (miễn phí):
  1. OBS → Settings → Video: Base và Output đều đặt **1080x1920**.
  2. Thêm nguồn **Browser**: URL `http://localhost:3000/?full`, Width 1080, Height 1920, tích "Control audio via OBS" nếu muốn chỉnh tiếng trong OBS.
  3. Bấm **Start Virtual Camera**.
  4. Trong TikTok LIVE Studio: **Thêm nguồn camera** → chọn **OBS Virtual Camera**.
  - Khi dùng cách này thì không cần mở cửa sổ game bằng file .bat nữa. Tiếng (nhạc, giọng đọc) lấy qua âm thanh hệ thống như bình thường.

## Nhạc nền 🎵
- Nhạc đàn tranh ngũ cung do code tự soạn (đệm, bass, mõ), cùng tiếng nước chảy và chim hót. Không dùng bài hát có sẵn nên không lo TikTok tắt tiếng vì bản quyền.
- Mưa cá thì có tiếng mưa. Kéo co cá khủng thì có trống dồn. Giọng đọc nói thì nhạc tự nhỏ lại.
- Trang quản lý → **🎵 Nhạc nền**: bật/tắt, âm lượng, bật/tắt tiếng môi trường.
- Muốn dùng bài riêng (không bản quyền): đặt tên `bgm.mp3` và bỏ vào `public/assets/`.
- Nhạc phát ra từ cửa sổ game, nên LIVE Studio phải bật **âm thanh hệ thống**.

## Giọng đọc 🔊
- **🎧 Nghe so sánh giọng:** mở `http://localhost:3000/giong.html` (hoặc nút "Nghe so sánh các giọng" trong trang quản lý).
  - Mỗi giọng nghe được ở 1x / 1,15x / 1,3x / 1,45x. Bỏ tích "Giữ nguyên độ cao" thì giọng tăng tốc sẽ cao, trong hơn.
  - Bấm **Dùng giọng này** để áp vào game ngay.
  - File mẫu nằm ở `public/samples/`.
- **Giọng HoaiMy (nữ, Microsoft) ổn định:** đọc bằng chính **cửa sổ game mở bằng Edge** (`2-mo-man-hinh-game.bat`). Edge có sẵn giọng "Microsoft Hoài My Online (Natural)", không bị chặn như khi server tự gọi.
  1. Chạy `1-chay-server.bat`, rồi `2-mo-man-hinh-game.bat` (để cửa sổ này mở suốt lúc live, thu nhỏ hay để sau cũng được).
  2. Mở `giong.html` → thẻ HoaiMy → chọn **1.45x** → **Dùng giọng này**.
  3. LIVE Studio: nguồn "Liên kết" lấy **hình**. Tiếng (giọng + nhạc) phát từ cửa sổ Edge, nên phải bật **âm thanh hệ thống**.
  - Server tự chọn cửa sổ có giọng HoaiMy để phát tiếng. Nguồn Liên kết trong LIVE Studio tự im, không bị tiếng đôi.
  - Quên mở cửa sổ Edge thì game tự đọc bằng chị Google, không bị im.
  - Trang quản lý hiện dòng "✅ Vừa đọc bằng: …" để biết đang đọc bằng giọng nào.
- **Giọng nam miễn phí: "An" (giọng có sẵn của Windows):** chọn "👨 Nam – An" trong trang quản lý.
  - Chạy ngay trên máy, không cần mạng, không cần key, không bị chặn.
  - Rất nhanh (mỗi câu khoảng 0,02 giây sau lần đầu), nhưng nghe hơi "máy" hơn giọng online.
  - Chỉnh tốc độ và độ cao giọng như các giọng khác. Kéo "Độ cao giọng" xuống khoảng 0,8–0,9 thì giọng trầm hơn.
- NamMinh (giọng nam online của Microsoft) đang bị chặn nhiều, mỗi câu 4–10 giây, không nên dùng khi live.
- **Giọng Adam (ElevenLabs, nam):**
  1. Trang quản lý → Giọng đọc → chọn "🎙️ Nam – Adam".
  2. Dán API key ElevenLabs (elevenlabs.io → Developers → API Keys), bấm **Lưu & đọc thử**.
  - Key chỉ lưu trên server, không gửi ra màn hình game.
  - Mỗi câu trừ credit ElevenLabs (khoảng 0,5 credit/ký tự, mô hình Flash v2.5 đọc tiếng Việt).
  - Sai key hoặc hết credit thì tự đọc bằng chị Google, trang quản lý báo lỗi.
  - Muốn giọng khác của ElevenLabs thì dán mã giọng vào ô "Mã giọng".
- **Giọng nữ mặc định: chị Google.** Server tự tạo file giọng đọc (cần Internet), không phụ thuộc trình duyệt.
- Có thể chọn HoaiMy (nữ) hoặc NamMinh (nam) của Microsoft, nhưng dịch vụ này hay bị chặn. Khi lỗi, game tự đọc bằng chị Google trong 3 phút rồi mới thử lại Microsoft.
- Lựa chọn "Giọng có sẵn của trình duyệt" chỉ dùng khi mất mạng.
- Giọng đọc phát ra từ **cửa sổ màn hình game**. Khung xem trước trong trang quản lý thì im lặng.
- Nếu trên màn hình hiện dòng đỏ "Bấm vào màn hình này 1 lần để bật giọng đọc", bấm 1 lần vào cửa sổ game.
- Trong **LIVE Studio**: bật **âm thanh hệ thống / Desktop audio**, để giọng đọc phát lên live.
- Trang quản lý → **🔊 Giọng đọc**: chọn giọng, tốc độ, âm lượng, bật/tắt từng loại (quà, follow, share, chào người mới, cá hiếm, mưa cá, bình luận) và nút **Đọc thử**.
- Muốn sửa câu đọc thì sửa các chỗ `this.say(...)` trong `src/game.js`.

## Hình ảnh (thư mục `public/assets/`)
| File | Bắt buộc | Ghi chú |
|---|---|---|
| `map.webp` | ✅ | Bản đồ nền 9:16. Code tự dò vùng nước (màu xanh) để vẽ nước chảy, lấp lánh, bóng cá. |
| `map-2.webp`, `map-rong.png`… | | Bản đồ khác (tên bắt đầu bằng `map`). Chọn trong trang quản lý → **📍 Bản đồ, chỗ đứng & nhân vật**. Mỗi bản đồ nhớ chỗ đứng riêng. |
| `map.mp4` | | Video lặp của bản đồ (image-to-video). Nếu có thì dùng thay ảnh tĩnh. |
| `char-1`, `char-2`, … (`.png` hoặc `.webp`, bao nhiêu cũng được) | | Nhân vật **quay mặt sang phải**, cần chĩa lên phía phải. Nền xanh lá #00FF00 sẽ được tự xóa; chân và đầu cần câu được tự dò. Thả thêm `char-9.webp`… là khoảng 15 giây sau game tự nhận, không cần tắt server. Cỡ nhân vật chỉnh bằng thanh **Cỡ nhân vật** trong trang quản lý. |
| `fish-*.png`, `junk-*.png` | | Hình cá, tên file xem trong `public/game.js` (mục `FISH_FILES`). |

- **Bản đồ rộng gấp đôi (mặc định bật, không cần ảnh mới):** game ghép thêm nửa ao lật gương bên phải, chỗ nối thành dải đảo giữa 2 con sông. Nhân vật giữ nguyên cỡ, **camera tự lia** qua lại giữa 2 nửa (mỗi nửa khoảng 15 giây, nửa nào có người thật thì xem lâu hơn, nửa không có ai thì bỏ qua). Người mới vào, đi tuần, kéo cá khủng thì camera vẫn bay tới đúng người đó dù ở nửa nào.
  - Lần đầu bật: chỗ đứng nửa trái được chép sang nửa phải, số chỗ câu gấp đôi (16 → 32). Tối đa 40 chỗ.
  - Bật/tắt và chỉnh số giây ở thẻ **📍 Bản đồ, chỗ đứng & nhân vật**. Ô chỗ đứng hiện cả 2 nửa để kéo chấm.
  - Muốn nhiều bot hơn để ao đông thì tăng **Số bot** ở thẻ 🤖.
- Đổi bản đồ: thả file `map-….webp` vào `public/assets`, chọn trong ô **Bản đồ**.
- Mở `http://localhost:3000/?fish` để xem cùng lúc 16 ảnh cá đã tách nền (con nào ghi "chưa có" là thiếu file).
- Mở `http://localhost:3000/?debug` để xem vùng nước máy dò được và hướng quăng câu của từng chỗ.

## Luật chơi
- 💬 **Bình luận**: vào ao, nhân vật tự câu. Gõ "câu" thì cá cắn sớm hơn.
- 🎁 **Quà**: mỗi quà cho 1 lượt câu may mắn (combo tối đa 10 lượt). Quà càng nhiều xu, tỉ lệ ra cá hiếm càng cao.

  | | Huyền thoại | Sử thi | Hiếm |
  |---|---|---|---|
  | Bot | 0.5% | 3% | 10% |
  | Hoa hồng (1 xu) | ~1.7% | ~8% | ~17% |
  | 30 xu | ~4% | ~18% | ~32% |
  | 500 xu | ~5% | ~22% | ~36% |
- ❤ **Thả tim**: đầy thanh thì **Mưa cá**, cả ao câu nhanh gấp đôi.
- ➕ **Follow / 🔁 Share**: được 3 mồi xịn, 3 lượt câu tiếp theo may mắn hơn.

## Lưu ý
- `tiktok-live-connector` **không phải API chính thức** của TikTok. Nếu một ngày không kết nối được, hãy tắt server rồi chạy lệnh `npm update tiktok-live-connector`.
- Nếu bị báo lỗi giới hạn / rate limit khi kết nối: tạo API key miễn phí tại eulerstream.com, rồi dán vào ô *Euler Stream API key*.
- Muốn đổi cá, điểm hoặc tỉ lệ thì sửa `src/fish.js`. Muốn đổi tên bot hoặc câu bot nói thì sửa đầu file `src/game.js`.
- Server chỉ mở cho máy này (`127.0.0.1`). Người khác trong mạng không vào được trang quản lý.
