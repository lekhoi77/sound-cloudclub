export type Song = {
  /** YouTube video id (11 ký tự) */
  videoId: string;
  title: string;
  /** Ảnh thumbnail, để trống thì hiện ô xám như Figma */
  thumbnail?: string;
};

export type QueueItem = Song & {
  id: string;
  addedBy: string;
  addedAt: number;
};

/** Vị trí phát do màn laptop (/tv) báo lên */
export type Position = {
  itemId: string | null;
  /** Số giây đã phát tại thời điểm `at` */
  elapsed: number;
  /** Thời lượng bài, 0 nếu chưa biết */
  duration: number;
  /** Thời điểm báo (ms, Date.now() của server) */
  at: number;
};

/** Điểm hát của một bài (do màn laptop chấm bằng mic) */
export type ScoreEntry = {
  itemId: string;
  title: string;
  /** Người thêm bài, coi như người hát */
  by: string;
  score: number;
  at: number;
};

export type PartyState = {
  version: number;
  nowPlaying: QueueItem | null;
  queue: QueueItem[];
  paused: boolean;
  position: Position;
  /** Điểm các bài gần đây, mới nhất ở đầu (tối đa 30) */
  scores: ScoreEntry[];
  updatedAt: number;
};

export type PartyAction =
  | { type: "add"; song: Song; by: string }
  | { type: "remove"; id: string }
  | { type: "jump"; id: string }
  | { type: "move"; id: string; to: number }
  | { type: "skip"; fromId: string }
  | { type: "pause"; paused: boolean }
  | { type: "progress"; itemId: string; elapsed: number; duration: number }
  | { type: "ended"; itemId: string }
  | { type: "score"; itemId: string; title: string; by: string; score: number };

export type ActionResult = { ok: true; state: PartyState } | { ok: false; error: string; state: PartyState };
