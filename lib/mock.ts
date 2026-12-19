import type { Song } from "./types";

/**
 * Danh sách mẫu, chỉ dùng khi chạy local mà chưa có YOUTUBE_API_KEY.
 * Mã video là giả nên trình phát trên laptop sẽ báo lỗi và tự qua bài.
 */
export const MOCK_CATALOG: Song[] = [
  { videoId: "mockNangTho", title: "Nàng Thơ Karaoke - Hoàng Dũng" },
  { videoId: "mockThangDn", title: "Thằng Điên Karaoke - JustaTee x Phương Ly" },
  { videoId: "mockBongHoa", title: "Bông Hoa Đẹp Nhất Karaoke - Quân A.P" },
  { videoId: "mockMotNgay", title: "Một Ngày Mới Karaoke - Chillies" },
  { videoId: "mockMuaHeXa", title: "Mùa Hè Xanh Karaoke - Indie Việt" },
  { videoId: "mockBuocQua", title: "Bước Qua Mùa Cô Đơn Karaoke - Vũ." },
  { videoId: "mockCoChang", title: "Có Chàng Trai Viết Lên Cây Karaoke - Phan Mạnh Quỳnh" },
  { videoId: "mockSauTatC", title: "Sau Tất Cả Karaoke - ERIK" },
  { videoId: "mockEmGaiMu", title: "Em Gái Mưa Karaoke - Hương Tràm" },
  { videoId: "mockLaLungV", title: "Lạ Lùng Karaoke - Vũ." },
  { videoId: "mockMotNhaD", title: "Một Nhà Karaoke - Da LAB" },
  { videoId: "mockXeDapTC", title: "Xe Đạp Karaoke - Thùy Chi x M4U" },
  { videoId: "mockKhanGio", title: "Chiếc Khăn Gió Ấm Karaoke - Khánh Phương" },
];
