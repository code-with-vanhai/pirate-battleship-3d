# Bắn Tàu Hải Tặc 3D

Trò bắn tàu trên bàn 8×8, đấu với máy, chạy ngoại tuyến trong trình duyệt. Dùng three.js (WebGL).

## Chơi

Tải repo về rồi mở bằng trình duyệt:

- [`index.html`](index.html): bản chính, dùng giao diện thiết kế lại. Xem [đặc tả](spec.md).
- [`classic/index.html`](classic/index.html): bản cổ điển.

Cả hai là tệp HTML độc lập: mở trực tiếp (`file://`), không cần mạng hay máy chủ.

## Phát triển

```sh
node src/build.mjs       # dựng bản chính từ src/ vào index.html
node classic/build.cjs   # cập nhật classic/index.html từ mã nguồn classic/
node --test              # kiểm thử luật cả hai bản và luồng chơi bản cổ điển
```

## Giấy phép

MIT, xem [LICENSE](LICENSE). three.js giữ giấy phép MIT của tác giả.
