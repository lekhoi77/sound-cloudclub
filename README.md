# Sound&Cloud club

Web app karaoke cho nhóm bạn đi chơi. Laptop nối loa phát video karaoke từ YouTube. Mọi người mở cùng một link trên điện thoại, tìm bài, bấm "+" để xếp hàng. Hết bài thì tự phát bài kế.

## Chức năng bản đầu

**Laptop (màn hình phát nhạc)**
- Bấm "Bắt đầu" một lần (trình duyệt bắt buộc có một cú bấm mới cho tự phát tiếng).
- Hiện mã QR và link chung lúc mới mở hoặc khi hết bài.
- Phát video full màn hình, hết bài tự phát bài kế, không đếm ngược.

**Điện thoại**
- Nhập tên một lần, máy nhớ cho lần sau.
- Tìm bài (tự thêm chữ "karaoke" vào câu tìm) hoặc dán link YouTube.
- Bấm "+" để thêm bài, thêm bao nhiêu bài liền cũng được. Bài nào thêm trước hát trước.
- Hàng chờ hiện tên người thêm từng bài, bài của mình được tô màu.
- Ai cũng tạm dừng, tiếp tục, qua bài, chỉnh âm lượng, xóa bài được.
- Chống trùng: không thêm bài đang trong hàng chờ hoặc đang hát.

## Không làm

- Đổi tone, chấm điểm (do dùng trình phát YouTube).
- Mã phòng: cả nhóm dùng chung một link và một hàng chờ.

## Dự kiến kỹ thuật

- Next.js, host trên Vercel.
- Upstash Redis (cài từ Vercel) để giữ hàng chờ và lệnh điều khiển.
- YouTube Data API v3, tìm bằng `search.list` với `videoEmbeddable=true` để bỏ video bị chặn phát ngoài YouTube. Mã API để trong biến môi trường `YOUTUBE_API_KEY`.
- Laptop hỏi server mỗi 1 đến 2 giây để nhận lệnh từ điện thoại, nên có độ trễ nhỏ.
- Nên tắt quảng cáo bằng extension trên trình duyệt của laptop.

## Chạy thử trên máy

Cần Node.js 18.18 trở lên.

```
npm install
npm run dev
```

Mở http://localhost:3000 bằng trình duyệt, bật chế độ điện thoại (F12, Toggle device toolbar) để xem đúng khổ.

Hiện app dùng **dữ liệu giả** lưu trong trình duyệt (`lib/mock.ts`, `lib/store.tsx`), chưa có backend. Muốn làm lại từ đầu thì xóa localStorage của trang.

## Cấu trúc

| Đường dẫn | Màn hình Figma |
|---|---|
| `/` | Login |
| `/home` | Homepage |
| `/stage` | Stage page, Queue full width (nút mũi tên), Drag (giữ bài để kéo) |
| `/add` | Add Song Screen |

- `app/tokens.css`: màu và cỡ chữ lấy từ `design-system/README.md`.
- `components/`: thẻ đang phát, danh sách hàng chờ (kéo thả bằng dnd-kit), chữ chạy.
- `public/illustrations/`: hình minh họa xuất từ Figma (bản 1x, nên thay bằng SVG).

## Thiết kế

Bản vẽ các màn hình: https://claude.ai/artifact/FMP2RpEmSDsTno5LJj5WTD (riêng tư).
