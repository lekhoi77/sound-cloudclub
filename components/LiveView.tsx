"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Broadcast, MonitorPlay, X } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import { loadYouTubeApi, YT_PAUSED, YT_PLAYING, type YTPlayer } from "@/lib/yt";
import { Vinyl } from "./Vinyl";

/** Lệch quá số giây này so với laptop thì tua lại cho khớp */
const MAX_DRIFT = 5;
/** Sau mỗi lần tua hoặc ra lệnh, chờ ít nhất từng này mili giây rồi mới can thiệp tiếp */
const COOLDOWN = 10_000;

const YT_UNSTARTED = -1;
const YT_CUED = 5;

/**
 * Nút icon + màn xem live: phát đúng video đang chạy trên laptop,
 * tắt tiếng (tiếng đã ra loa), tự canh theo giây đang hát của laptop.
 */
export function LiveButton({ className = "", header = false }: { className?: string; header?: boolean }) {
  const { state } = useParty();
  const [open, setOpen] = useState(false);
  const live = !!state.nowPlaying;

  return (
    <>
      <button
        type="button"
        className={`live-btn ${header ? "live-btn--header" : ""} ${className}`}
        onClick={() => setOpen(true)}
        disabled={!live}
        aria-label="Watch what's playing on the laptop"
      >
        {header ? (
          <Broadcast size={24} aria-hidden="true" />
        ) : (
          <MonitorPlay size={24} weight="fill" aria-hidden="true" />
        )}
        <span>Live</span>
      </button>
      {open && <LiveView onClose={() => setOpen(false)} />}
    </>
  );
}

function LiveView({ onClose }: { onClose: () => void }) {
  const { state, elapsed } = useParty();
  const song = state.nowPlaying;

  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const loadedRef = useRef<string | null>(null);
  const latest = useRef({ state, elapsed });
  latest.current = { state, elapsed };
  const lastAct = useRef(0); // lần cuối ra lệnh tua / phát cho trình phát
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [failed, setFailed] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Đóng bằng phím Esc, khoá cuộn nền
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  function sync() {
    const p = playerRef.current;
    if (!p || !readyRef.current) return;
    const { state: s, elapsed: e } = latest.current;
    if (!s.nowPlaying) {
      p.pauseVideo();
      return;
    }
    if (loadedRef.current !== s.nowPlaying.id) {
      loadedRef.current = s.nowPlaying.id;
      lastAct.current = Date.now();
      setFailed(false);
      p.loadVideoById({ videoId: s.nowPlaying.videoId, startSeconds: Math.max(0, Math.floor(e)) });
      p.mute();
      return;
    }
    const ps = p.getPlayerState();
    if (s.paused) {
      if (ps === YT_PLAYING) p.pauseVideo();
      return;
    }
    // Đang tải hoặc đệm thì để yên, đừng ra lệnh dồn dập (làm video bật tắt liên tục)
    if (ps === YT_PAUSED || ps === YT_UNSTARTED || ps === YT_CUED) {
      if (Date.now() - lastAct.current > 3000) {
        lastAct.current = Date.now();
        p.playVideo();
      }
      return;
    }
    // Chỉ canh lại giây khi đang phát bình thường và đã qua thời gian chờ
    if (ps === YT_PLAYING && Date.now() - lastAct.current > COOLDOWN) {
      if (Math.abs(p.getCurrentTime() - e) > MAX_DRIFT) {
        lastAct.current = Date.now();
        p.seekTo(e, true);
      }
    }
  }

  useEffect(() => {
    if (!mounted || !hostRef.current) return;
    let cancelled = false;
    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return;
      playerRef.current = new YT.Player(hostRef.current, {
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, disablekb: 1 },
        events: {
          onReady: () => {
            readyRef.current = true;
            playerRef.current?.mute();
            sync();
          },
          onError: () => setFailed(true),
        },
      });
    });
    const t = setInterval(sync, 2000);
    return () => {
      cancelled = true;
      clearInterval(t);
      playerRef.current?.destroy();
      playerRef.current = null;
      readyRef.current = false;
      loadedRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // Bài đổi, tạm dừng, hoặc lệnh mới từ server
  useEffect(() => {
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.nowPlaying?.id, state.paused, state.version]);

  if (!mounted) return null;

  return createPortal(
    <div className="live" role="dialog" aria-modal="true" aria-label="Live view">
      <div className="live__bar">
        <div className="live__status">
          <Vinyl size="sm" />
          {song ? (state.paused ? "Paused" : "Live on the laptop") : "Nothing is playing"}
        </div>
        <button type="button" className="icon-btn live__close" onClick={onClose} aria-label="Close live view">
          <X size={28} />
        </button>
      </div>

      <div className="live__screen">
        <div ref={hostRef} />
        {(!song || failed) && (
          <div className="live__msg">
            {song ? "This video can't be shown here." : "Add a song to start the party."}
          </div>
        )}
      </div>

      {song && (
        <div className="live__info">
          <h2>{song.title}</h2>
          <p>
            By <b>{song.addedBy}</b> · Muted, the sound plays on the laptop speakers
          </p>
        </div>
      )}
    </div>,
    document.body,
  );
}
