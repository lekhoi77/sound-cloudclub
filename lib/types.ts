export type Song = {
  /** YouTube video id */
  videoId: string;
  title: string;
  /** Ảnh thumbnail, để trống thì hiện ô xám như Figma */
  thumbnail?: string;
  /** Thời lượng tính bằng giây (chỉ dùng cho thanh tiến trình) */
  duration: number;
};

export type QueueItem = Song & {
  id: string;
  addedBy: string;
};

export type PartyState = {
  nowPlaying: QueueItem | null;
  queue: QueueItem[];
  paused: boolean;
  /** Số giây đã phát của bài hiện tại */
  elapsed: number;
};
