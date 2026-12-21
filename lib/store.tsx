"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { applyAction, emptyState, estimateElapsed, isQueued as queuedIn } from "./party";
import { Info, WarningCircle } from "@phosphor-icons/react";
import type { PartyAction, PartyState, Song } from "./types";

/**
 * Kho dữ liệu phía trình duyệt.
 * - Hỏi /api/party mỗi 1,5 giây (dừng khi tab bị ẩn) để thấy thay đổi của người khác.
 * - Bấm nút: cập nhật ngay trên máy mình, rồi gửi lệnh lên server; server trả state chuẩn.
 */

const NAME_KEY = "scc.name";
const POLL_MS = 1500;

type SendResult = { ok: true } | { ok: false; error: string };

type Store = {
  /** Đã đọc xong tên lưu trên máy */
  ready: boolean;
  /** Đã nhận state lần đầu từ server */
  loaded: boolean;
  offline: boolean;
  notice: string;
  clearNotice: () => void;
  name: string;
  setName: (name: string) => void;
  state: PartyState;
  elapsed: number;
  /** Chưa có màn hình nào (trang /tv) đang phát: laptop chưa mở /tv hoặc đã đóng */
  screenOffline: boolean;
  isQueued: (videoId: string) => boolean;
  /** Hỏi server ngay để thấy bài người khác vừa thêm */
  refresh: () => Promise<void>;
  addSong: (song: Song, opts?: { silent?: boolean }) => Promise<SendResult>;
  removeSong: (id: string) => void;
  jumpSong: (id: string) => void;
  moveSong: (id: string, to: number) => void;
  skip: () => void;
  setPaused: (paused: boolean) => void;
  /** Chỉ màn laptop dùng */
  send: (action: PartyAction) => Promise<SendResult>;
};

const Ctx = createContext<Store | null>(null);

export function PartyProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string; kind: "info" | "error" } | null>(null);
  const toastId = useRef(0);
  const notice = toast?.text ?? "";
  const setNotice = useCallback((text: string, kind: "info" | "error" = "error") => {
    setToast(text ? { id: ++toastId.current, text, kind } : null);
  }, []);
  const [name, setNameState] = useState("");
  const [state, setState] = useState<PartyState>(emptyState);
  const [pendingAdds, setPendingAdds] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());

  const offset = useRef(0); // giờ server - giờ máy
  const inFlight = useRef(0);
  const versionRef = useRef(-1);

  const accept = useCallback((next: PartyState, serverTime: number) => {
    offset.current = serverTime - Date.now();
    // Bỏ qua phản hồi cũ hơn cái đang có
    if (next.version < versionRef.current) return;
    versionRef.current = next.version;
    setState(next);
    setLoaded(true);
    setOffline(false);
  }, []);

  useEffect(() => {
    try {
      setNameState(localStorage.getItem(NAME_KEY) ?? "");
    } catch {
      /* bộ nhớ trình duyệt không dùng được */
    }
    setReady(true);
  }, []);

  // Hỏi server định kỳ
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function poll() {
      if (stop) return;
      if (document.visibilityState === "visible" && inFlight.current === 0) {
        try {
          const res = await fetch("/api/party", { cache: "no-store" });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Server error");
          if (inFlight.current === 0) accept(data.state, data.serverTime);
        } catch (e) {
          setOffline(true);
          if (e instanceof Error && /Redis|YOUTUBE/.test(e.message)) setNotice(e.message);
        }
      }
      timer = setTimeout(poll, POLL_MS);
    }
    poll();
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        poll();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [accept]);

  // Có điểm mới do laptop chấm: báo cho mọi điện thoại
  const lastScoreId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!loaded) return;
    const top = state.scores?.[0];
    if (lastScoreId.current === undefined) {
      lastScoreId.current = top?.itemId ?? null; // điểm có sẵn lúc mở trang thì không báo
      return;
    }
    if (top && top.itemId !== lastScoreId.current) {
      lastScoreId.current = top.itemId;
      setNotice(top.by === name ? `You scored ${top.score}!` : `${top.by} scored ${top.score}!`, "info");
    }
  }, [loaded, state.scores, name, setNotice]);

  // Thông báo tự ẩn sau 3 giây
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  // Đồng hồ cho thanh tiến trình
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const send = useCallback(
    async (action: PartyAction): Promise<SendResult> => {
      inFlight.current += 1;
      // Cập nhật ngay trên máy mình cho mượt (trừ "add" vì server mới biết mã bài)
      if (action.type !== "add") {
        setState((s) => {
          try {
            return applyAction(s, action, Date.now() + offset.current);
          } catch {
            return s;
          }
        });
      }
      try {
        const res = await fetch("/api/party", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(action),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: data.error ?? "Something went wrong. Try again." };
        versionRef.current = -1; // tin state server vừa trả
        accept(data.state, data.serverTime);
        return { ok: true };
      } catch {
        setOffline(true);
        return { ok: false, error: "Can't reach the server. Check your Wi-Fi." };
      } finally {
        inFlight.current -= 1;
      }
    },
    [accept],
  );

  const report = useCallback(
    (r: SendResult, okText?: string) => {
      if (!r.ok) setNotice(r.error);
      else if (okText) setNotice(okText, "info");
    },
    [setNotice],
  );

  const setName = useCallback((n: string) => {
    setNameState(n);
    try {
      localStorage.setItem(NAME_KEY, n);
    } catch {
      /* bỏ qua */
    }
  }, []);

  const isQueued = useCallback(
    (videoId: string) => queuedIn(state, videoId) || pendingAdds.includes(videoId),
    [state, pendingAdds],
  );

  const refresh = useCallback(async () => {
    if (inFlight.current > 0) return;
    try {
      const res = await fetch("/api/party", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && inFlight.current === 0) accept(data.state, data.serverTime);
    } catch {
      /* lần hỏi định kỳ sau sẽ thử lại */
    }
  }, [accept]);

  const addSong = useCallback(
    async (song: Song, opts?: { silent?: boolean }) => {
      setPendingAdds((p) => [...p, song.videoId]);
      const r = await send({ type: "add", song, by: name || "Guest" });
      setPendingAdds((p) => p.filter((v) => v !== song.videoId));
      if (!r.ok && /already/i.test(r.error)) {
        // Người khác vừa thêm bài này: không báo lỗi, chỉ cập nhật để nút hiện "Added"
        await refresh();
      } else {
        report(r, opts?.silent ? undefined : "Song added");
      }
      return r;
    },
    [send, name, report, refresh],
  );

  const value = useMemo<Store>(
    () => ({
      ready,
      loaded,
      offline,
      notice,
      clearNotice: () => setToast(null),
      name,
      setName,
      state,
      elapsed: estimateElapsed(state, now + offset.current),
      screenOffline: isScreenOffline(state, now + offset.current),
      isQueued,
      refresh,
      addSong,
      removeSong: (id) => void send({ type: "remove", id }).then((r) => report(r, "Song removed")),
      jumpSong: (id) => void send({ type: "jump", id }).then((r) => report(r, "Playing next")),
      moveSong: (id, to) => void send({ type: "move", id, to }).then((r) => report(r, `Moved to ${ordinal(to + 1)}`)),
      skip: () => {
        if (state.nowPlaying) void send({ type: "skip", fromId: state.nowPlaying.id }).then((r) => report(r, "Skipped"));
      },
      setPaused: (paused) => void send({ type: "pause", paused }).then(report),
      send,
    }),
    [ready, loaded, offline, notice, name, setName, state, now, isQueued, refresh, addSong, send, report],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {(toast || offline) && (
        <div
          key={toast?.id ?? "offline"}
          className={`toast${toast?.kind === "error" || !toast ? " toast--error" : ""}`}
          role="status"
          onClick={() => setToast(null)}
        >
          {!toast || toast.kind === "error" ? (
            <WarningCircle size={24} aria-hidden="true" />
          ) : (
            <Info size={24} aria-hidden="true" />
          )}
          <span>{toast?.text ?? "Can't reach the server. Retrying…"}</span>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useParty() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useParty phải nằm trong PartyProvider");
  return v;
}

function ordinal(n: number) {
  const r = n % 100;
  if (r >= 11 && r <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10]}`;
}

export function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Trang /tv báo tiến độ mỗi 5 giây khi đang phát. Quá 20 giây không có báo cáo nào
 * (bài vừa chạy chưa có, hoặc đã mất) tức là không có màn hình nào đang phát.
 */
const SCREEN_GRACE_MS = 20_000;
function isScreenOffline(state: PartyState, serverNow: number) {
  const p = state.position;
  if (!state.nowPlaying || p.itemId !== state.nowPlaying.id) return false;
  if (state.paused) return false;
  return serverNow - p.at > SCREEN_GRACE_MS;
}
