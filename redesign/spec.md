# Bắn Tàu Hải Tặc: đặc tả thiết kế lại (bản 2, 24/12/2026)

Trạng thái: **đề xuất, chờ duyệt**. Thay phần hình ảnh và bố cục của `v2/dac-ta-thiet-ke.md`. Luật chơi giữ nguyên.

- Bản chạy: `prototype/index.html` (một tệp, ngoại tuyến, mở thẳng bằng trình duyệt). Chơi được trọn ván với `rules.cjs` nguyên văn.
- Mã nguồn dễ đọc: `prototype/src/`, dựng lại bằng `node prototype/src/build.mjs`.
- Mở thẳng một màn hình: thêm vào URL `#placement`, `#battle`, `#win`, `#loss`, ghép với `&view=boat`, `&sky=rain|fog|storm`, `&side=own`, `&turns=N`, `&seed=N`. Ví dụ `index.html#battle&view=boat&sky=storm`.

Khi văn bản này và bản chạy khác nhau, lấy số liệu ở mã nguồn.

## 1. Bản hiện tại yếu ở đâu, bản mới đổi gì

| Bản hiện tại | Bản mới |
|---|---|
| Góc cao (mặc định) chỉ thấy nước, không trời, không đảo | Biển cuộn xuống sau bàn cờ nên góc cao vẫn có chân trời, đảo và Hòn Đầu Lâu |
| Mặt biển là một mẫu đốm trắng mờ lặp lại | Màu theo độ sâu thật, bọt dạng ren, sóng vỗ bờ, vệt nắng, bóng tàu |
| Bàn cờ là khung dây 1 px | Bến gỗ nổi: viền màu phe, thẻ chữ A–H / 1–8, đèn, dây thừng, phao ở giao điểm lưới |
| Sáu tàu gần như giống nhau; tàu chìm là khối đen | Sáu tàu khác màu, khác biểu tượng buồm, khác số cột buồm; xác tàu có hình riêng |
| Đảo hình nêm, nhìn giả | Núi đá vôi kiểu Hạ Long, bãi cát, dừa, tán lá rời |
| Hộp tối bo góc ở bốn góc; màu vàng dùng cho mọi thứ | Giấy da, gỗ, đồng, vải. Mỗi màu một nhiệm vụ (mục 2) |
| Lượt chơi là một dòng chữ nhỏ | Dải băng giữa màn hình, đổi màu và lật khi đổi lượt |
| Số tàu còn lại chỉ có chữ | Bảng hạm đội hai bên: ảnh từng tàu, vạch máu từng ô, dấu đầu lâu khi chìm |
| Khay xếp tàu chỉ có chữ "1 · 2 ô" | Thẻ ảnh dựng từ chính mô hình 3D, có tên và số ô |
| Màn hình đầu và kết quả là hộp thoại trên bàn cờ | Cảnh riêng: hoàng hôn, chạng vạng có pháo hoa, bão với soái hạm chìm |
| Nút "Bàn theo tọa độ" luôn chiếm chỗ | Chuyển vào bảng chọn ☰ |

## 2. Màu giao diện

| Token | Giá trị | Chỉ dùng cho |
|---|---|---|
| `--ink` | `#241530` | Viền 3 px, chữ trên giấy |
| `--paper` / `--paper-2` | `#fdebc4` / `#f3d49a` | Nền thông tin: khay tàu, nhật ký, kết quả, hộp thoại |
| Gỗ | `#a9683a → #74431f` | Nền điều khiển phụ, bệ nút bắn |
| `--brass` | `#ffc23d` | Lựa chọn đang bật, ô đang ngắm |
| `--coral` | `#f7653c → #e63a25 (34%) → #c92a18`, mép `#8f1a16` | **Một** hành động chính mỗi màn hình |
| `--own` / `--own-dk` | `#137a92` / `#0b4c60` | Phe ta: băng lượt, bảng hạm đội, viền bàn |
| `--foe` / `--foe-dk` | `#b8283c` / `#6f1426` | Phe địch, cùng vị trí |
| Chữ phụ trên giấy | `#5c3a2c` | 8,5:1 |

**Tương phản đo từ điểm ảnh thật sau từng chữ** (313 nhãn, 11 trạng thái, cả hai cỡ màn hình, lấy mức xấu gần nhất):

| Loại | Thấp nhất | Yêu cầu |
|---|---|---|
| Chữ nhỏ | 4,7:1 (nút gỗ), băng lượt 4,8, số trên bảng hạm đội 4,9 | 4,5:1 |
| Chữ lớn trên nút san hô | 3,8:1 | 3:1 (≥ 24 px) |

- Nút san hô **chỉ mang chữ từ 24 px**. Đây là mức riêng cho chữ lớn, không phải lỗi cần sửa; đừng đặt chữ nhỏ lên màu này.
- Thẻ hạm đội không hoạt động (điện thoại) chỉ tối nền và vạch máu; tên và số giữ sáng.
- Nút đang khoá nằm ngoài các mức trên: chữ của nó chỉ đạt khoảng 2,8–4,1:1 tuỳ chỗ trên dải xám. Trạng thái đó luôn có trên băng lượt, nên không được chỉ báo bằng nút.
- Chữ nằm thẳng trên cảnh (tên vịnh, câu giới thiệu, chữ TRÚNG!) không có nền cố định, nên tự mang viền mực 2 px trở lên. Viền làm bằng bóng chữ hoặc bản sao phía sau, không dùng `paint-order` (trình duyệt cũ bỏ qua với chữ HTML).

Màu tàu ta: Cá Chuồn `#e4503a`, Sao Biển `#f0a92e`, Cua Đá `#2a9d74`, Cá Mập `#2c7fd1`, Bạch Tuộc `#8b53c6`, Vua Biển `#c4233b`. Tên tàu chỉ để kể chuyện, không ảnh hưởng luật.

## 3. Chữ

- **Hai Tac** (`haitac.woff2`, 9,4 KB, nhúng base64): bộ chữ hoa tự vẽ bằng mã trong `build_font.py`, đủ dấu tiếng Việt. Dùng cho tiêu đề, nút, băng lượt, nhãn ô, số liệu. Chữ có dấu cần dòng cao từ 1,2; riêng tên trò chơi là 1,16. Chữ thường tự hiện thành chữ hoa.
- Nội dung còn lại: `'Segoe UI', system-ui, -apple-system, Roboto, 'Noto Sans', Arial`. Không dùng Georgia và Trebuchet MS: hai phông này thiếu dấu tiếng Việt trên Windows.
- Cỡ: tên trò chơi 66–128 px; nút chính 34 (đầu) / 27 (bắn); tiêu đề giấy 31; băng lượt 17–24 (điện thoại 14–18, ở 360 px là 15,5); nội dung 15–16; nhỏ nhất 11,5 (tên tàu trên thẻ ở điện thoại).

## 4. Bố cục

### Máy tính (≥ 760 px; số đo ở 1400×800)
| Màn hình | Bố cục |
|---|---|
| Mở đầu | Trái: tên, một câu, **Chơi ngay**, Cách chơi. Phải: soái hạm. Hòn Đầu Lâu và mặt trời ở giữa |
| Xếp tàu | Bàn ta bên trái; khay giấy 430 px bên phải: 6 thẻ (2 cột), Xoay / Ngẫu nhiên / Xoá hết, **Ra khơi** kèm bộ đếm n/6 |
| Trận, góc cao | Trên: hạm đội ta, băng lượt, hạm đội địch. Giữa: hai bàn bằng nhau, bàn không tới lượt tối đi 20–26%. Dưới: công cụ, bệ gỗ [Mục tiêu + **Bắn**], nhật ký 3 dòng |
| Trận, góc thuyền | Chỉ bàn địch; mũi tàu với hai khẩu pháo ở tiền cảnh. Bàn ta thành hải đồ 196 px góc trái dưới |
| Kết quả | Chữ lớn trên trái, soái hạm trái, giấy số liệu phải. Xem bàn địch: hiện lại hai bàn, lộ hết tàu địch |

Cụm công cụ luôn ở góc trái dưới, cùng thứ tự: góc nhìn, thời tiết, âm thanh, ☰.

Cửa sổ Windows hiếm khi đúng 1400×800, nên bố cục đổi theo cỡ:

| Cửa sổ | Thay đổi |
|---|---|
| < 1346 px | Nút góc nhìn chỉ còn biểu tượng |
| ≤ 1240 px | Nhật ký và nút bắn thu nhỏ |
| ≤ 1180 px, trong trận | Hai thanh góc nhìn và thời tiết thành hai nút tròn như điện thoại, để không đè lên hải đồ |
| Cao ≤ 640 px | Thẻ tàu, tiêu đề và nút chính thấp hơn; bàn được thêm chiều cao |
| Dọc, < 1000 px (máy tính bảng, cửa sổ hẹp) | Dùng bố cục một bàn của điện thoại |

Điều kiện "một bàn" nằm ở đúng hai chỗ và phải giống nhau: `phone` trong `app.js` và `@media` trong `styles.css`. Khi cửa sổ vượt qua ngưỡng này giữa trận (xoay máy tính bảng, kéo cửa sổ), cảnh trở về bên của lượt hiện tại và dựng lại đúng các bàn cần có; ô ngắm, lượt và thời tiết giữ nguyên.

### Điện thoại dọc (< 760 px; số đo ở 360×740)
| Vùng | Nội dung |
|---|---|
| y 8–58 | ☰, băng lượt, âm thanh, đổi góc (46 px) |
| y 60–190 | Trời, đảo, Hòn Đầu Lâu. Không đặt điều khiển |
| Giữa | Một bàn, rộng gần hết màn hình. Số hàng nằm trong cột A |
| Cách đáy 83 px | Hai thẻ hạm đội, cũng là tab "địch / ta" (cao 50). Bấm Bắn khi đang xem bàn ta thì tự chuyển về bàn địch |
| Đáy | Nút thời tiết 56 px (mở bảng 4 lựa chọn), **Bắn D4** cao 60 |
| Góc thuyền thêm | Hải đồ 98 px bên trái, 4 nút nhích 44 px bên phải, một khẩu pháo ở giữa |

Màn hình thấp hơn 480 px và nằm ngang: hiện lời nhắc xoay dọc, không cố dồn bố cục.

### Cỡ ô đo trên bản chạy (px, ô nhỏ nhất)
Mức sàn ≥ 40×30 áp dụng cho chạm trên điện thoại. Nó **chỉ được bảo đảm ở 360×740, góc nhìn chuẩn, mức phóng 1**.

| Cửa sổ | Góc cao | Góc thuyền (hàng xa) |
|---|---|---|
| **Điện thoại 360×740** | 40,8 × 35,9 | 40,3 × 31,4 |
| 1400×800 | 50 × 39 | 50 × 19 |
| 1920×950 | 60 × 47 | 58 × 22 |
| 1280×600 (máy 1080p, phóng 150%) | 40 × 31 | 37 × 14 |
| 960×940 (nửa màn hình) | 42 × 34 | 49 × 19 |
| 820×1180 (máy tính bảng dọc) | 93 × 82 | 91 × 71 |

- **Góc thuyền trên máy tính có hàng xa dẹt**: đủ cho chuột, nhỏ với ngón tay. Đây là cái giá của góc nhìn thấp. Lối khác: phóng to, phím mũi tên, bảng toạ độ, hoặc góc cao.
- **Ngoài điều kiện đó, ô trên điện thoại nhỏ hơn mức sàn:**

  | 360 px ngang | Góc cao | Góc thuyền |
  |---|---|---|
  | Xoay 45° | 26,4 × 26,4 | 25,0 × 25,0 |
  | Thu nhỏ hết cỡ (1,22) | 33,5 × 29,7 | 33,2 × 26,0 |
  | Màn hình cao 680 (thanh địa chỉ đang hiện) | 39,5 × 34,7 | 33,9 × 26,5 |
  | Màn hình cao 640 | 34,3 × 30,2 | 28,2 × 22,1 |

  Phóng to hết cỡ (0,55) thì khoảng nửa số ô nằm ngoài màn hình và chưa có cách lia. Chạm lần đầu chỉ chọn ô, phải bấm Bắn hoặc chạm lại chính ô đó mới bắn, nên chạm lệch không mất lượt; nút la bàn trả về góc chuẩn.
- **Chờ quyết định:** muốn giữ mức sàn ở mọi hướng nhìn thì cần thêm một chế độ ngắm riêng; muốn giữ ở màn hình thấp thì phải cắt bớt dải trời.
- Mọi nút trên điện thoại ≥ 44×44. Ô của bảng toạ độ là ô ngắm (sàn 40×30), đo được 40,6 × 40,6.

## 5. Máy quay

`Stage.shot()` trả về một khuôn hình; `Rig` tự tính khoảng cách để khung `hw × hd` nằm trọn giữa các lề HUD.

| Khuôn hình | Nghiêng (rad) | FOV | Lề trên/dưới |
|---|---|---|---|
| Góc cao, máy tính | 0,98 | 30° | 28,5% (cửa sổ thấp: tới 23,5%) / 12,8% H |
| Góc thuyền, máy tính | 0,46 | 44° | 33% / 24,5% H |
| Xếp tàu, máy tính | 1,00 | 30° | 16,5% / 10,5% H, phải 35% |
| Góc cao, điện thoại | 1,12 | 14° | 196 / 186 px |
| Góc thuyền, điện thoại | 0,93 | 14° | 188 / 262 px |
| Mở đầu, kết quả | 0,055 | 40° (điện thoại 46°) | khoảng cách cố định |

- **Biển cuộn.** Quá mép bàn, đỉnh lưới của mọi vật được uốn theo mặt trụ (`bendW` trong `core.js`) để chân trời rơi đúng chỗ. Mặt bàn luôn phẳng nên chọn ô chỉ là cắt tia với mặt phẳng y = 0.
- Kéo để xoay 360°, cuộn hoặc chụm để thu phóng (0,55–1,22). Khi lệch góc chuẩn, hiện nút la bàn; bấm để trở về. Thẻ chữ quay theo từng góc 90° để không bao giờ ngược. Lúc xếp tàu máy quay đứng yên.
- **Điện thoại chỉ dựng một bàn khi máy quay đã xoay** (`Stage.stand`). Biển cuộn ngay sau bàn đang xem, nên bàn thứ hai sẽ treo lơ lửng trên trời nếu còn hiện. Khi nhìn thẳng, bàn kia nằm ngoài khung và vẫn được giữ để cảnh lướt giữa hai bàn liền mạch; khi đã xoay, đổi bàn là cắt cảnh. Khung hình cũng nới ra khi xoay ngang để thẻ chữ A–H không bị mép màn hình cắt.
- **Tàu không che ô (quy tắc đã khoá).** Tâm của mọi ô trống luôn thấy được, từ mọi hướng xoay:
  - Sàn nghiêng 0,95 rad khi có tàu nguyên vẹn trên cảnh, tăng dần tới 1,11 khi phóng to; góc thuyền 0,46.
  - Kích thước tàu trong `DIM` thoả `(y − 0,05) / tan(0,95) < khoảng cách tới tâm ô bên cạnh` với mọi đỉnh.
  - `shipFrame` hạ thêm cột buồm ở hàng xa theo đúng đường nhìn (góc mặc định trên máy tính: tới 20% ở nửa bàn phía xa, 0% ở phía gần).
  - Xác tàu không còn cột và buồm. Cờ góc bến tự hạ khi quay ra phía trước. Lan can góc thuyền tụt xuống khi phóng to.
  - Huy hiệu đầu lâu (`shipFrame`) và lửa (`Effects.lean`) cũng theo quy tắc này: nhìn càng thấp thì huy hiệu càng hạ sát xác tàu và nhỏ lại, lửa càng thấp và dời về mép trước của ô. Khói, cột nước và vụ nổ chỉ thoáng qua nên không tính.
  - Vạch lưới bị thân tàu che được vẽ mờ xuyên qua tàu.

## 6. Trạng thái ô

| Trạng thái | Hình | Không phụ thuộc màu |
|---|---|---|
| Rê chuột | Ô sáng nhẹ | con trỏ chữ thập |
| Đang ngắm | 4 góc vàng, vòng gạch quay, cả hàng và cột sáng nhẹ; góc thuyền thêm cột sáng | khung góc, toạ độ trên nút bắn |
| Trượt | Phao trắng đai xanh, vòng bọt, gợn sóng | phao tròn |
| Trúng (địch) | Hai tấm ván cháy bắt chéo, lửa, khói | hình chữ X |
| Trúng (ta) | Lửa trên đúng ô của tàu; vạch máu đổi cam | lửa |
| Chìm | Xác tàu cháy đen, nước sẫm, viền đỏ nét đứt chạy, huy hiệu đầu lâu | viền và huy hiệu |
| Xếp hợp lệ / không | Tàu nhấc lên, ô xanh / tàu và ô đỏ | bị từ chối kèm lời nhắc |

**Giữ bí mật.** Vị trí tàu địch chưa chìm không có trong cảnh, HUD, bảng toạ độ hay nhãn đọc màn hình; chỉ xuất hiện khi luật báo chìm, hoặc khi xem lại sau ván. Ảnh trên bảng hạm đội là hình chung theo độ dài tàu, dựng lúc tải. Đạn địch luôn xuất phát từ cùng một điểm ngoài bàn để quỹ đạo không lộ vị trí.

**Kết quả chỉ hiện khi đạn chạm.** Luật biết kết quả ngay lúc bắn, nên HUD, bảng toạ độ và cảnh cùng đọc một bản chụp (`boards` trong `app.js`), chỉ thay ở `publish()` lúc đạn chạm. Vẽ lại giữa chừng (đổi góc, thời tiết, tắt tiếng) không được làm lộ.

## 7. Thời tiết và ánh sáng

Thời tiết chỉ là hình và tiếng. Mọi giá trị nằm trong bảng `WEATHER` (`light.js`) và được nội suy, nên thêm một kiểu trời là thêm một dòng.

| | Trời (chân → đỉnh) | Biển (nông → sâu) | Riêng |
|---|---|---|---|
| Nắng | `#c4ecfb → #1277d6` | `#86f2dc → #14b0c6 → #0a6cb0` | mây tích, lấp lánh, vệt nắng ở vùng nông |
| Mưa | `#a3b8c4 → #4d687e` | `#74c9bd → #2c8d9f → #1f5f7f` | ba lớp mưa, vòng giọt trên nước |
| Sương | `#f0dfd2 → #a9bfd4` | `#a6e2d2 → #5cafb4 → #3d8799` | dải sương quanh đảo; bàn cờ không bị phủ |
| Bão đêm | `#2f416e → #0c1433` | `#3f8f9c → #1a4a6e → #0f2c52` | sóng cao gấp 4,5 lần nắng, sét mỗi 8–17 giây, đèn bến, mắt đầu lâu rực |

Ba cảnh có ánh sáng riêng: mở đầu khi chọn Nắng là **hoàng hôn**; thắng là **chạng vạng** để pháo hoa nổi; thua là **bão**. Vào trận thì trở về đúng thời tiết người chơi chọn.

## 8. Chuyển động

| Việc | Thời lượng | Ghi chú |
|---|---|---|
| Đổi góc nhìn | 700 ms, easeInOutCubic | giữ ô ngắm, lượt, thời tiết, đạn đang bay |
| Xếp tàu → trận | 1000 ms | bến địch trồi lên |
| Mở đầu / kết quả / chơi lại | sóng quét 560 + 620 ms | đổi cảnh khi màn hình bị che |
| Đổi tab bàn (điện thoại) | 520 ms | tự chuyển sang bàn ta khi địch bắn; bấm Bắn từ tab ta thì chờ lia xong mới bắn |
| Đổi thời tiết | 1500 ms | |
| Đạn bay | 560 ms + 26 ms mỗi ô | cung cao 0,8 + 0,17 × khoảng cách |
| Trượt | cột nước 0,95 s, ba vòng bọt | nghỉ 850 ms |
| Trúng | chớp 0,16 s, cầu lửa, mảnh ván, vòng xung kích, rung nhẹ | nghỉ 950 ms |
| Chìm | nổ nối từng ô cách 170 ms, tàu ngóc mũi rồi lật trong 1,9 s | đổi sang xác tàu ở 45%, dưới làn khói |
| Chữ TRƯỢT / TRÚNG! / CHÌM! | 1,25 s | đặt phía trên ô, không che vụ nổ |
| Địch "ngắm" | 800 ms (điện thoại 900) | |

`prefers-reduced-motion`: máy quay tối đa 150 ms, không rung, không sét, không sóng quét, không pháo hoa.

Góc thuyền trên máy tính không thấy bàn ta, nên khi địch bắn: tiếng pháo, chớp và rung nếu trúng, hải đồ phóng nhẹ, một dòng thông báo. Báo bằng cách nào được chọn đúng lúc đạn chạm, theo góc nhìn đang mở.

Rời trận giữa phát bắn: phát đó mất quyền ghi kết quả ngay khi bấm; đạn, hẹn giờ và hiệu ứng của nó bị huỷ khi sóng che kín màn hình. Mỗi lúc chỉ có một đợt sóng quét; yêu cầu sau thay yêu cầu trước.

## 9. Âm thanh

Giữ bộ tổng hợp Web Audio hiện có (`createPirateEffects`). Thêm ba mục vào cùng bảng: `place`, `thunder`, `firework`. Nút âm thanh luôn hiện, phím M. Tiếng nền theo cảnh đang hiện: thua thì nghe bão dù người chơi chọn Nắng; ra khỏi màn hình đó thì trở về thời tiết đã chọn.

## 10. Truy cập

- Bàn phím: mũi tên dời ô (bỏ qua ô đã bắn), Enter/Space bắn, V đổi góc, R xoay tàu, M tắt tiếng, Esc đóng hộp thoại.
- `aria-live` đọc từng phát bắn, thời tiết, tiến độ xếp tàu. Mọi nút biểu tượng có nhãn.
- **Bảng toạ độ** (☰) là bản 8×8 bằng nút thật. Chọn một ô thì bảng đóng và tiêu điểm nhảy tới nút Bắn. Bản chạy mới có phần trận đấu; khi ghép phải giữ cả phần xếp tàu, xem bàn ta, xem lại, và chơi được khi không có WebGL như bản hiện tại.

## 11. Hiệu năng

| Đo từ bản chạy (gồm lượt vẽ bóng) | Lệnh vẽ | Tam giác |
|---|---|---|
| Máy tính, góc cao | 101 | 417 nghìn |
| Máy tính, góc thuyền | 78 | 350 nghìn |
| Điện thoại, góc cao | 96 | 212 nghìn |
| Điện thoại, góc thuyền | 99 | 217 nghìn |

- Tệp dựng xong 909 KB (giới hạn 2 MB), không yêu cầu mạng.
- Mật độ điểm ảnh tối đa 1,75 (máy tính) và 2 (điện thoại). Khung hình chậm hơn 25 ms kéo dài thì **chỉ giảm độ phân giải**, thấp nhất 1; không tắt hiệu ứng.
- Tab ẩn: dừng vòng vẽ và âm thanh, quay lại thì chạy tiếp.
- Số tam giác **vượt ngân sách của bản 1** (150 nghìn máy tính, 60 nghìn điện thoại); số lệnh vẽ thì trong ngân sách. Phần lớn là đảo và cây; điện thoại đã dùng lưới thưa hơn. Nếu máy thật chậm, làm theo thứ tự: (1) bỏ vẽ các đảo nằm sau lưng máy quay, hiện vẫn vẽ hết vì phép uốn làm sai phép cắt khung có sẵn của three.js; (2) giảm số tán lá trong `world.js`.
- **Tốc độ khung hình: NOT_TESTED** (máy dựng chỉ có bộ vẽ bằng CPU).
- Chương trình đổ bóng nào không liên kết được thì hiện thông báo thay vì màn hình đen.

## 12. Ghép vào repo

1. Chép `prototype/src/` (trừ `rules.cjs`, `three.min.js`, `app.js`) và phần nhúng phông vào quy trình `build.cjs`.
2. Thay lớp cảnh của `index.html` bằng `Stage`. Trò chơi chỉ gọi: `set`, `setFleet`, `setGhost`, `setBoards`, `aim`, `hover`, `shoot`, `setWeather`, `pick`, `resetOrbit`.
3. Giữ bộ điều khiển trong `game.js` làm nguồn đúng về luồng chơi; lấy cách nối HUD từ `app.js`. Truyền kết quả qua `shoot(..., commit)` để bảng chỉ đổi lúc đạn chạm.
4. Bỏ HUD, lưới dây, đảo, nước và phông tiêu đề cũ. Không giữ song song hai bộ.

`Stage` **không cắm thẳng** vào `game.js` hiện tại được. Các chỗ phải đổi:

| Chỗ nối | `game.js` / `index.html` hiện tại | `Stage` mới |
|---|---|---|
| Góc nhìn | số: 0 cao, 1 thuyền | chuỗi: `'high'`, `'boat'` |
| Tàu đang kéo | `{id, x, y, vertical, valid}` | `{ship: {id, x, y, vertical}, ok}` |
| Cập nhật cảnh | một lệnh `update(state)`, `preset`, `reset` | `set`, `setBoards`, `setFleet`, `setGhost`, `aim`, `resetOrbit` |
| Chọn ô | `cellAt(x, y, snap)`, `snap` tính bằng px | `pick(x, y, slack)`, `slack` tính bằng ô |
| Bắn | `fire(bàn bị bắn, event, xong)` | `shoot(bên bắn, ô, trạng thái, commit)`, trả về Promise. **Truyền cùng một bên là bắn ngược** |
| Công bố kết quả | hẹn giờ cố định 610 ms (giảm chuyển động: 75) | trong `commit()`, thời điểm tuỳ quãng đạn bay |
| Sang lượt | hẹn giờ 750 ms, phát cuối chờ cảnh | khi Promise của `shoot` xong |
| Âm thanh | `createPirateEffects` nằm trong `game.js` | cùng tên, thêm 3 tiếng, trong `audio.js`; chỉ giữ một bản |
| Dựng tệp | `build.cjs` thay khối `bundle:start … bundle:end` | `build.mjs` thay các dấu `/*CSS*/ … /*APP*/`; chọn một |

Bỏ hẳn hai hẹn giờ cũ, nếu giữ cả hai thì kết quả lộ sớm hoặc địch bắn hai lần. Mẫu HUD mới không có 19 `id` mà `game.js` đang gọi (`fleet`, `status`, `replay`, `quality`, `minimap`, `tabs`…). Ba phép kiểm trong `game.test.cjs` phải chuyển sang, không được bỏ: đổi cỡ cửa sổ khi đang xem bàn ta, mất con trỏ khi đang kéo tàu, và kết quả chờ cảnh diễn xong rồi chơi lại với bàn trống. Không đưa `window.game` và các lối tắt `#…` vào bản phát hành.

| Tệp | Vai trò |
|---|---|
| `core.js`, `toon.js` | biến dùng chung, biển cuộn, vật liệu |
| `sea.js`, `sky.js`, `light.js`, `world.js` | nước, trời, thời tiết, đảo |
| `emblems.js`, `ships.js`, `board.js`, `deck.js` | biểu tượng, tàu, bến và dấu ô, mũi tàu góc thuyền |
| `fx.js`, `rig.js`, `stage.js` | hiệu ứng, máy quay, điều phối cảnh |
| `paint.js`, `styles.css`, `index.template.html` | chất liệu giấy/gỗ, HUD |

## 13. Nghiệm thu

1. Đổi góc, thời tiết hoặc tắt tiếng giữa trận, kể cả khi đạn đang bay: ô ngắm, lượt, bảng và nhật ký không đổi, số tàu còn lại không nhảy trước khi đạn chạm.
2. 360×740: mọi ô ≥ 40×30 và chạm tâm ô nào chọn đúng ô đó ở cả hai góc; mọi nút ≥ 44×44, không tràn ngang.
3. Xoay đủ 360° ở mức nghiêng thấp nhất, cả khi phóng to và thu nhỏ: không tâm ô nào bị tàu, xác tàu, huy hiệu, lửa, bến, cờ, lan can hay pháo che. Ca khó nhất: xác tàu ở C5–E5, ô D4, góc thuyền.
4. Trước khi chìm, không vị trí tàu địch nào có trong cảnh, HUD, bảng toạ độ hay nhãn đọc màn hình.
5. Bốn thời tiết × hai góc: đọc được lưới, nhãn và ba loại dấu.
6. Windows: đủ dấu tiếng Việt ở tiêu đề khi ngắt mạng; không hộp thoại nào hiện thanh cuộn (trình duyệt không giao diện giấu thanh cuộn, nên phải bật lên khi kiểm).
7. Ẩn tab: số khung vẽ đứng yên.
8. Các cỡ cửa sổ ở mục 4: không bảng nào đè nhau, không chữ nào bị cắt, không ô nào nằm dưới HUD.
9. Điện thoại, xoay máy quay ở cả hai góc và cả hai bàn: chỉ thấy một bàn, không vật nào lơ lửng trên trời.
10. Rời màn hình kết quả bằng cả ba lối: thời tiết trở về đúng kiểu người chơi đã chọn.
11. Về màn hình đầu lúc đạn đang bay, lúc tàu đang chìm và ngay sau phát cuối: không lỗi, không kẹt sóng quét, không hiệu ứng sót lại.
12. Góc thuyền: đưa chuột từ mặt biển sang nút bấm, chụm hai ngón khi đã xoay: hạm đội ta không hiện ra khi bến của nó đang ẩn.

## 14. Chưa kiểm chứng

- Trình duyệt Windows với GPU thật: hình ảnh, tốc độ khung hình, thời gian biên dịch chương trình đổ bóng. Mới chạy trên Chromium headless vẽ bằng CPU (SwiftShader).
- **Rủi ro lớn nhất, cần thử đầu tiên:** ở một bản dựng rất sớm, khi thử GPU trong WSL (trình điều khiển Mesa D3D12), mọi chương trình đổ bóng đều không liên kết được, nhật ký lỗi trống và mất ngữ cảnh WebGL. Chưa tìm ra nguyên nhân; sau đó GPU trong WSL bị cấm dùng nên chưa thử lại. Trên SwiftShader tất cả đều liên kết được. Nếu lỗi này xảy ra, trò chơi hiện thông báo thay vì màn hình đen.
- Điện thoại thật: cảm giác chạm, nhiệt, pin, tốc độ. Safari và Firefox chưa mở thử.
- Mất ngữ cảnh WebGL giữa ván (hay gặp khi điện thoại chuyển ứng dụng) và chương trình đổ bóng hỏng sau lúc tải: chưa thử. Phép kiểm lúc tải chỉ bao các chương trình đã biên dịch khi đó.
- Âm thanh chưa nghe thử; ba tiếng mới chỉ được cân mức theo các tiếng cũ.
- Hiển thị Segoe UI: máy dựng không có phông này nên chữ nội dung trong ảnh chụp là phông thay thế.
