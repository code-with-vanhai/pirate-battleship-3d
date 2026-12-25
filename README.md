# Bắn Tàu Hải Tặc 3D

Trò bắn tàu trên bàn 8×8, đấu với máy, chạy ngoại tuyến trong trình duyệt. Dùng three.js (WebGL).

## Chơi

Tải repo về rồi mở bằng trình duyệt:

- `index.html`: bản chính.
- `redesign/prototype/index.html`: bản thử giao diện mới. Đặc tả ở `redesign/spec.md`.

## Phát triển

```sh
node build.cjs                          # đưa rules.cjs và game.js vào index.html
node redesign/prototype/src/build.mjs   # dựng lại bản thử giao diện mới
node --test                             # chạy kiểm thử
```

## Giấy phép

MIT, xem [LICENSE](LICENSE). three.js giữ giấy phép MIT của tác giả.
