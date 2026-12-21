import type { PartyAction, PartyState, QueueItem, Song } from "./types";

/** Logic hàng chờ, không phụ thuộc nơi lưu. Dùng chung cho server. */

export const MAX_QUEUE = 200;
const VIDEO_ID = /^[\w-]{11}$/;

export function emptyState(): PartyState {
  return {
    version: 0,
    nowPlaying: null,
    queue: [],
    paused: false,
    position: { itemId: null, elapsed: 0, duration: 0, at: 0 },
    scores: [],
    updatedAt: 0,
  };
}

export class PartyError extends Error {}

function clean(text: unknown, max: number) {
  return String(text ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Kiểm tra và làm sạch dữ liệu bài hát gửi từ điện thoại */
export function cleanSong(input: unknown): Song {
  const s = (input ?? {}) as Partial<Song>;
  const videoId = String(s.videoId ?? "");
  if (!VIDEO_ID.test(videoId)) throw new PartyError("That YouTube link doesn't look right.");
  const title = clean(s.title, 150) || "YouTube video";
  let thumbnail: string | undefined;
  if (typeof s.thumbnail === "string" && /^https:\/\/i\d?\.ytimg\.com\//.test(s.thumbnail)) {
    thumbnail = s.thumbnail.slice(0, 300);
  }
  return { videoId, title, thumbnail };
}

export function isQueued(state: PartyState, videoId: string) {
  return state.nowPlaying?.videoId === videoId || state.queue.some((q) => q.videoId === videoId);
}

function startItem(state: PartyState, item: QueueItem | null, now: number): PartyState {
  return {
    ...state,
    nowPlaying: item,
    paused: false,
    position: { itemId: item?.id ?? null, elapsed: 0, duration: 0, at: now },
  };
}

function advance(state: PartyState, now: number): PartyState {
  const [next, ...rest] = state.queue;
  return startItem({ ...state, queue: rest }, next ?? null, now);
}

/** Số giây đã phát ước tính tại thời điểm `now` */
export function estimateElapsed(state: PartyState, now: number) {
  const p = state.position;
  if (!state.nowPlaying || p.itemId !== state.nowPlaying.id) return 0;
  const extra = state.paused ? 0 : Math.max(0, (now - p.at) / 1000);
  const e = p.elapsed + extra;
  return p.duration > 0 ? Math.min(e, p.duration) : e;
}

/**
 * Áp một lệnh lên state, trả về state mới (chưa tăng version).
 * Ném PartyError nếu lệnh không hợp lệ.
 */
export function applyAction(state: PartyState, action: PartyAction, now: number): PartyState {
  switch (action.type) {
    case "add": {
      const song = cleanSong(action.song);
      if (isQueued(state, song.videoId)) throw new PartyError("This song is already in the queue.");
      if (state.queue.length >= MAX_QUEUE) throw new PartyError("The queue is full.");
      const item: QueueItem = {
        ...song,
        id: `${song.videoId}-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        addedBy: clean(action.by, 24) || "Guest",
        addedAt: now,
      };
      if (!state.nowPlaying) return startItem(state, item, now);
      return { ...state, queue: [...state.queue, item] };
    }
    case "remove":
      return { ...state, queue: state.queue.filter((q) => q.id !== action.id) };
    case "jump": {
      const item = state.queue.find((q) => q.id === action.id);
      if (!item) return state;
      return { ...state, queue: [item, ...state.queue.filter((q) => q.id !== action.id)] };
    }
    case "move": {
      const from = state.queue.findIndex((q) => q.id === action.id);
      if (from < 0) return state;
      const to = Math.max(0, Math.min(state.queue.length - 1, Math.floor(Number(action.to) || 0)));
      if (from === to) return state;
      const queue = [...state.queue];
      const [item] = queue.splice(from, 1);
      queue.splice(to, 0, item);
      return { ...state, queue };
    }
    case "skip":
    case "ended": {
      // Chỉ qua bài nếu bài đang phát đúng là bài người gửi thấy,
      // để 2 người bấm Skip cùng lúc (hoặc laptop báo hết bài 2 lần) chỉ qua 1 bài.
      const fromId = action.type === "skip" ? action.fromId : action.itemId;
      if (!state.nowPlaying || state.nowPlaying.id !== fromId) return state;
      return advance(state, now);
    }
    case "pause": {
      const paused = !!action.paused;
      if (paused === state.paused) return state;
      return {
        ...state,
        paused,
        position: { ...state.position, elapsed: estimateElapsed(state, now), at: now },
      };
    }
    case "progress": {
      if (!state.nowPlaying || state.nowPlaying.id !== action.itemId) return state;
      const elapsed = Math.max(0, Number(action.elapsed) || 0);
      const duration = Math.max(0, Number(action.duration) || 0);
      return { ...state, position: { itemId: action.itemId, elapsed, duration, at: now } };
    }
    case "score": {
      const itemId = clean(action.itemId, 80);
      const score = Math.round(Number(action.score));
      if (!itemId || !Number.isFinite(score) || score < 0 || score > 100) throw new PartyError("Bad score.");
      const scores = state.scores ?? []; // dữ liệu cũ trong Redis chưa có trường này
      if (scores.some((s) => s.itemId === itemId)) return state; // mỗi bài chỉ chấm một lần
      const entry = {
        itemId,
        title: clean(action.title, 150) || "YouTube video",
        by: clean(action.by, 24) || "Guest",
        score,
        at: now,
      };
      return { ...state, scores: [entry, ...scores].slice(0, 30) };
    }
    default:
      throw new PartyError("Unknown action.");
  }
}
