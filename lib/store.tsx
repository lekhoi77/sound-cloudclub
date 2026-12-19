"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { initialState, makeItem } from "./mock";
import type { PartyState, QueueItem, Song } from "./types";

/**
 * Kho dữ liệu tạm, chạy hoàn toàn trên trình duyệt.
 * Khi có backend, các hàm bên dưới sẽ gọi API (Next.js route + Upstash Redis)
 * thay vì sửa state tại chỗ; giao diện không cần đổi.
 */

const STATE_KEY = "scc.party.v1";
const NAME_KEY = "scc.name";

type Store = {
  ready: boolean;
  name: string;
  setName: (name: string) => void;
  state: PartyState;
  isQueued: (videoId: string) => boolean;
  addSong: (song: Song) => boolean;
  removeSong: (id: string) => void;
  jumpSong: (id: string) => void;
  moveSong: (from: number, to: number) => void;
  skip: () => void;
  togglePause: () => void;
};

const Ctx = createContext<Store | null>(null);

function advance(s: PartyState): PartyState {
  const [next, ...rest] = s.queue;
  return { ...s, nowPlaying: next ?? null, queue: rest, elapsed: 0, paused: false };
}

export function PartyProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [name, setNameState] = useState("");
  const [state, setState] = useState<PartyState>(() => initialState());

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STATE_KEY);
      if (saved) setState(JSON.parse(saved) as PartyState);
      setNameState(localStorage.getItem(NAME_KEY) ?? "");
    } catch {
      /* bộ nhớ trình duyệt không dùng được: giữ dữ liệu mẫu */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      /* bỏ qua */
    }
  }, [state, ready]);

  // Giả lập bài đang phát chạy theo thời gian; hết bài thì tự sang bài kế.
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(() => {
      setState((s) => {
        if (!s.nowPlaying || s.paused) return s;
        if (s.elapsed + 1 >= s.nowPlaying.duration) return advance(s);
        return { ...s, elapsed: s.elapsed + 1 };
      });
    }, 1000);
    return () => clearInterval(t);
  }, [ready]);

  const setName = useCallback((n: string) => {
    setNameState(n);
    try {
      localStorage.setItem(NAME_KEY, n);
    } catch {
      /* bỏ qua */
    }
  }, []);

  const isQueued = useCallback(
    (videoId: string) =>
      state.nowPlaying?.videoId === videoId || state.queue.some((q) => q.videoId === videoId),
    [state],
  );

  const addSong = useCallback(
    (song: Song) => {
      if (isQueued(song.videoId)) return false;
      const item: QueueItem = makeItem(song, name || "Guest");
      setState((s) =>
        s.nowPlaying ? { ...s, queue: [...s.queue, item] } : { ...s, nowPlaying: item, elapsed: 0 },
      );
      return true;
    },
    [isQueued, name],
  );

  const removeSong = useCallback((id: string) => {
    setState((s) => ({ ...s, queue: s.queue.filter((q) => q.id !== id) }));
  }, []);

  const jumpSong = useCallback((id: string) => {
    setState((s) => {
      const item = s.queue.find((q) => q.id === id);
      if (!item) return s;
      return { ...s, queue: [item, ...s.queue.filter((q) => q.id !== id)] };
    });
  }, []);

  const moveSong = useCallback((from: number, to: number) => {
    setState((s) => {
      if (from === to || from < 0 || to < 0 || from >= s.queue.length || to >= s.queue.length) return s;
      const q = [...s.queue];
      const [it] = q.splice(from, 1);
      q.splice(to, 0, it);
      return { ...s, queue: q };
    });
  }, []);

  const skip = useCallback(() => setState((s) => advance(s)), []);
  const togglePause = useCallback(() => setState((s) => ({ ...s, paused: !s.paused })), []);

  const value = useMemo(
    () => ({
      ready,
      name,
      setName,
      state,
      isQueued,
      addSong,
      removeSong,
      jumpSong,
      moveSong,
      skip,
      togglePause,
    }),
    [ready, name, setName, state, isQueued, addSong, removeSong, jumpSong, moveSong, skip, togglePause],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useParty() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useParty phải nằm trong PartyProvider");
  return v;
}

export function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
