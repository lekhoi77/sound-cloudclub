import type { PartyState, QueueItem, Song } from "./types";

/**
 * Dữ liệu giả để bấm thử giao diện. Khi nối backend, phần tìm kiếm sẽ gọi
 * YouTube Data API qua /api/search, còn hàng chờ lấy từ Redis qua /api/state.
 */
export const MOCK_CATALOG: Song[] = [
  { videoId: "mock-nang-tho", title: "Nàng Thơ Karaoke - Hoàng Dũng", duration: 254 },
  { videoId: "mock-thang-dien", title: "Thằng Điên Karaoke - JustaTee x Phương Ly", duration: 271 },
  { videoId: "mock-bong-hoa", title: "Bông Hoa Đẹp Nhất Karaoke - Quân A.P", duration: 262 },
  { videoId: "mock-mot-ngay-moi", title: "Một Ngày Mới Karaoke - Chillies", duration: 233 },
  { videoId: "mock-mua-he-xanh", title: "Mùa Hè Xanh Karaoke - Indie Việt", duration: 219 },
  { videoId: "mock-buoc-qua", title: "Bước Qua Mùa Cô Đơn Karaoke - Vũ.", duration: 288 },
  { videoId: "mock-co-chang-trai", title: "Có Chàng Trai Viết Lên Cây Karaoke - Phan Mạnh Quỳnh", duration: 302 },
  { videoId: "mock-sau-tat-ca", title: "Sau Tất Cả Karaoke - ERIK", duration: 247 },
  { videoId: "mock-em-gai-mua", title: "Em Gái Mưa Karaoke - Hương Tràm", duration: 296 },
  { videoId: "mock-la-lung", title: "Lạ Lùng Karaoke - Vũ.", duration: 263 },
  { videoId: "mock-mot-nha", title: "Một Nhà Karaoke - Da LAB", duration: 241 },
  { videoId: "mock-xe-dap", title: "Xe Đạp Karaoke - Thùy Chi x M4U", duration: 278 },
  { videoId: "mock-chiec-khan-gio", title: "Chiếc Khăn Gió Ấm Karaoke - Khánh Phương", duration: 269 },
];

let seq = 0;
export function makeItem(song: Song, addedBy: string): QueueItem {
  seq += 1;
  return { ...song, id: `${song.videoId}-${Date.now().toString(36)}-${seq}`, addedBy };
}

function pick(videoId: string) {
  const song = MOCK_CATALOG.find((s) => s.videoId === videoId);
  if (!song) throw new Error(videoId);
  return song;
}

export function initialState(): PartyState {
  return {
    nowPlaying: makeItem(pick("mock-nang-tho"), "Le Khoi"),
    queue: [
      makeItem(pick("mock-xe-dap"), "Le Khoi"),
      makeItem(pick("mock-thang-dien"), "Le Khoi"),
      makeItem(pick("mock-bong-hoa"), "Le Khoi"),
      makeItem(pick("mock-mot-ngay-moi"), "Minh Anh"),
      makeItem(pick("mock-mua-he-xanh"), "Gia Bao"),
      makeItem(pick("mock-chiec-khan-gio"), "Gia Bao"),
    ],
    paused: false,
    elapsed: 64,
  };
}

/** Lấy mã video từ link YouTube (watch, youtu.be, shorts, embed, live) */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  const m = text.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/,
  );
  return m ? m[1] : null;
}

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** Tìm giả: lọc danh sách mẫu, bỏ dấu để gõ "nang tho" cũng ra "Nàng Thơ" */
export async function mockSearch(query: string): Promise<Song[]> {
  await new Promise((r) => setTimeout(r, 350));
  const id = parseYouTubeId(query);
  if (id) {
    return [
      {
        videoId: id,
        title: "YouTube video from your link",
        thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
        duration: 240,
      },
    ];
  }
  const q = normalize(query.trim());
  if (!q) return MOCK_CATALOG;
  return MOCK_CATALOG.filter((s) => normalize(s.title).includes(q));
}
