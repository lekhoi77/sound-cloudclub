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

## Đưa lên Vercel (làm một lần)

1. **Tạo project:** trên vercel.com chọn Add New, Project, rồi import repo `sound-cloudclub` và bấm Deploy.
2. **Nối Redis:** trong project, mở tab Storage, chọn Upstash for Redis, tạo database (gói Free) và Connect vào project. Vercel tự thêm biến `KV_REST_API_URL` và `KV_REST_API_TOKEN`.
3. **Tạo mã YouTube:** vào console.cloud.google.com, tạo project, bật **YouTube Data API v3** (APIs & Services, Library), rồi tạo API key (Credentials, Create credentials, API key). Nên giới hạn key chỉ cho YouTube Data API v3.
4. **Thêm mã vào Vercel:** Settings, Environment Variables, thêm `YOUTUBE_API_KEY`, rồi vào Deployments và Redeploy bản mới nhất.
5. **Hát:** trên laptop nối loa mở `https://<tên-project>.vercel.app/tv`, bấm **Start the party**. Mọi người quét mã QR trên màn hình.

Mẹo: laptop mở bằng trình duyệt có extension chặn quảng cáo, và bấm F11 cho toàn màn hình.

## Chạy thử trên máy

Cần Node.js 18.18 trở lên.

```
npm install
npm run dev
```

- Điện thoại: http://localhost:3000 (bật chế độ điện thoại bằng F12, Toggle device toolbar).
- Laptop: http://localhost:3000/tv

Không có `.env.local` thì app vẫn chạy: hàng chờ lưu trong bộ nhớ server, ô tìm bài dùng danh sách mẫu (mã video giả nên laptop sẽ báo lỗi và tự qua bài, muốn phát thật thì dán link YouTube). Xem `.env.example` để nối Redis và YouTube khi chạy trên máy.

## Cách hoạt động

- **Hàng chờ** lưu ở Redis, một khóa duy nhất cho cả nhóm. Mỗi lần ghi có số version, hai người bấm cùng lúc thì người sau tự đọc lại rồi áp lệnh, không ai bị mất bài.
- **Điện thoại** hỏi `/api/party` mỗi 1,5 giây (dừng khi khóa màn hình), bấm nút thì gửi lệnh `POST /api/party`.
- **Laptop** (`/tv`) phát bằng trình phát YouTube chính thức, làm theo lệnh Pause/Skip, báo vị trí phát mỗi 5 giây để điện thoại hiện thanh tiến trình. Hết bài hoặc video bị chủ kênh chặn thì tự qua bài kế.
- **Tìm bài** (`/api/search`): YouTube Data API, tự thêm chữ "karaoke", chỉ lấy video cho phát ngoài YouTube, lưu kết quả 6 tiếng để tìm lại không tốn lượt. Dán link thì dùng oEmbed, không tốn lượt.
- **Lượt tìm:** mỗi lần tìm tốn 100 trong 10.000 đơn vị miễn phí mỗi ngày, tức khoảng 100 lần tìm mới mỗi ngày.

## Cấu trúc

| Đường dẫn | Màn hình |
|---|---|
| `/` | Login |
| `/home` | Homepage |
| `/stage` | Stage page, Queue full width (nút mũi tên), Drag (giữ bài để kéo) |
| `/add` | Add Song Screen |
| `/tv` | Laptop: mã QR và trình phát (chưa có trong Figma) |

- `lib/party.ts`: logic hàng chờ (thêm, xóa, Jump, kéo thả, qua bài, tạm dừng).
- `lib/server/`: lưu Redis và gọi YouTube, chỉ chạy trên server.
- `lib/store.tsx`: kho dữ liệu phía trình duyệt.
- `app/tokens.css`: màu và cỡ chữ lấy từ `design-system/README.md`.
- `public/illustrations/`: hình minh họa xuất từ Figma (bản 1x, nên thay bằng SVG).

## Thiết kế

Bản vẽ các màn hình: https://claude.ai/artifact/FMP2RpEmSDsTno5LJj5WTD (riêng tư).
