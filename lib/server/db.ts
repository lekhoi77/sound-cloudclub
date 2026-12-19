import { Redis } from "@upstash/redis";
import { PartyError, applyAction, emptyState } from "../party";
import type { PartyAction, PartyState } from "../types";

/**
 * Nơi lưu state của buổi hát.
 * - Có biến môi trường Upstash (trên Vercel): lưu trong Redis, mọi máy dùng chung.
 * - Chạy local không có Redis: lưu tạm trong bộ nhớ của server (mất khi tắt server).
 */

const STATE_KEY = "scc:party:v1";
const VERSION_KEY = "scc:party:v1:version";

// Ghi khi version chưa đổi kể từ lúc đọc; nếu đã đổi thì báo để đọc lại và thử lại.
const CAS_SCRIPT = `
local cur = redis.call('GET', KEYS[2])
if (cur or '0') == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2])
  redis.call('SET', KEYS[2], ARGV[3])
  return 1
end
return 0
`;

type Store = {
  read(): Promise<PartyState>;
  /** Ghi nếu version hiện tại vẫn là `expected`. Trả false nếu đã có người ghi trước. */
  write(expected: number, next: PartyState): Promise<boolean>;
  cacheGet<T>(key: string): Promise<T | null>;
  cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void>;
};

function redisFromEnv(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

function redisStore(redis: Redis): Store {
  return {
    async read() {
      const s = await redis.get<PartyState>(STATE_KEY);
      return s ?? emptyState();
    },
    async write(expected, next) {
      const r = await redis.eval(
        CAS_SCRIPT,
        [STATE_KEY, VERSION_KEY],
        [String(expected), JSON.stringify(next), String(next.version)],
      );
      return Number(r) === 1;
    },
    async cacheGet<T>(key: string) {
      return (await redis.get<T>(key)) ?? null;
    },
    async cacheSet(key, value, ttlSeconds) {
      await redis.set(key, value, { ex: ttlSeconds });
    },
  };
}

type MemoryGlobal = {
  __sccState?: PartyState;
  __sccCache?: Map<string, { value: unknown; until: number }>;
};

function memoryStore(): Store {
  const g = globalThis as MemoryGlobal;
  g.__sccState ??= emptyState();
  g.__sccCache ??= new Map();
  const cache = g.__sccCache;
  return {
    async read() {
      return structuredClone(g.__sccState!);
    },
    async write(expected, next) {
      if (g.__sccState!.version !== expected) return false;
      g.__sccState = structuredClone(next);
      return true;
    },
    async cacheGet<T>(key: string) {
      const hit = cache.get(key);
      if (!hit || hit.until < Date.now()) return null;
      return hit.value as T;
    },
    async cacheSet(key, value, ttlSeconds) {
      cache.set(key, { value, until: Date.now() + ttlSeconds * 1000 });
    },
  };
}

let store: Store | null = null;

export class ConfigError extends Error {}

export function getStore(): Store {
  if (store) return store;
  const redis = redisFromEnv();
  if (redis) {
    store = redisStore(redis);
  } else if (process.env.VERCEL) {
    // Trên Vercel mỗi lần gọi có thể chạy ở máy khác, bộ nhớ tạm sẽ làm mỗi người thấy một hàng chờ khác.
    throw new ConfigError(
      "Redis is not connected. Add Upstash Redis to this Vercel project, then redeploy.",
    );
  } else {
    store = memoryStore();
  }
  return store;
}

export function usingRedis() {
  return !!redisFromEnv();
}

export async function readState() {
  return getStore().read();
}

/** Áp lệnh với chống ghi đè: nếu 2 người bấm cùng lúc, người sau đọc lại state mới rồi áp lệnh. */
export async function runAction(action: PartyAction) {
  const s = getStore();
  for (let attempt = 0; attempt < 6; attempt++) {
    const cur = await s.read();
    const now = Date.now();
    const next = applyAction(cur, action, now);
    if (next === cur) return cur;
    const saved = { ...next, version: cur.version + 1, updatedAt: now };
    if (await s.write(cur.version, saved)) return saved;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
  }
  throw new PartyError("Too many people tapped at once. Try again.");
}
