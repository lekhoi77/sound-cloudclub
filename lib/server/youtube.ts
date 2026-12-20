import { getStore } from "./db";
import { MOCK_CATALOG } from "../mock";
import type { Song } from "../types";

export class SearchError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

/** Lấy mã video từ link YouTube (watch, youtu.be, shorts, embed, live, music) */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  const m = text.match(
    /(?:youtu\.be\/|(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/,
  );
  return m ? m[1] : null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'" };

/** YouTube trả tên bài có ký tự mã hóa như &#39; &amp; */
export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** Dán link: hỏi oEmbed (không tốn lượt API), đồng thời biết video có cho phát ngoài YouTube không */
async function lookupLink(id: string): Promise<Song[]> {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  } catch {
    throw new SearchError("Couldn't reach YouTube. Try again.");
  }
  if (res.status === 401 || res.status === 403) {
    throw new SearchError("This video can't be played outside YouTube. Pick another karaoke version.", 422);
  }
  if (!res.ok) throw new SearchError("Couldn't find that video.", 404);
  const data = (await res.json()) as { title?: string };
  return [{ videoId: id, title: decodeEntities(data.title ?? "YouTube video"), thumbnail: thumb(id) }];
}

type YTSearch = {
  items?: { id?: { videoId?: string }; snippet?: { title?: string } }[];
  error?: { errors?: { reason?: string }[]; message?: string };
};

async function youtubeSearch(q: string, key: string, karaoke: boolean): Promise<Song[]> {
  const query = karaoke && !/karaoke/i.test(q) ? `${q} karaoke` : q;
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    videoSyndicated: "true",
    maxResults: "15",
    regionCode: "VN",
    relevanceLanguage: "vi",
    safeSearch: "moderate",
    q: query,
    key,
  });
  let res: Response;
  try {
    res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new SearchError("Couldn't reach YouTube. Try again.");
  }
  const data = (await res.json().catch(() => ({}))) as YTSearch;
  if (!res.ok) {
    const reason = data.error?.errors?.[0]?.reason ?? "";
    if (/quota|rateLimit/i.test(reason)) {
      throw new SearchError("Search limit reached for today. Paste a YouTube link instead.", 429);
    }
    console.error("YouTube search failed", res.status, data.error?.message);
    throw new SearchError("YouTube search isn't working right now. Paste a YouTube link instead.");
  }
  return (data.items ?? [])
    .filter((it) => it.id?.videoId)
    .map((it) => ({
      videoId: it.id!.videoId!,
      title: decodeEntities(it.snippet?.title ?? "YouTube video"),
      thumbnail: thumb(it.id!.videoId!),
    }));
}

/** Tìm bài, có lưu tạm kết quả 6 tiếng để cả nhóm tìm lại cùng bài không tốn thêm lượt */
export async function searchSongs(
  raw: string,
  karaoke = true,
): Promise<{ items: Song[]; source: "link" | "youtube" | "mock" }> {
  const q = raw.trim().slice(0, 200);
  const id = parseYouTubeId(q);
  if (id) return { items: await lookupLink(id), source: "link" };
  if (!q) return { items: [], source: "youtube" };

  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    if (process.env.VERCEL) throw new SearchError("YOUTUBE_API_KEY is missing on Vercel.", 503);
    const nq = normalize(q.replace(/karaoke/gi, ""));
    return { items: MOCK_CATALOG.filter((s) => normalize(s.title).includes(nq)), source: "mock" };
  }

  const cacheKey = `scc:search:v2:${karaoke ? "k" : "a"}:${normalize(q)}`;
  const store = getStore();
  const cached = await store.cacheGet<Song[]>(cacheKey).catch(() => null);
  if (cached) return { items: cached, source: "youtube" };
  const items = await youtubeSearch(q, key, karaoke);
  await store.cacheSet(cacheKey, items, 6 * 60 * 60).catch(() => undefined);
  return { items, source: "youtube" };
}
