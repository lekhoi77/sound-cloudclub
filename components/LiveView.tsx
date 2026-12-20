"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Broadcast, MonitorPlay, X } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import { loadYouTubeApi, YT_PAUSED, YT_PLAYING, type YTPlayer } from "@/lib/yt";
import { Vinyl } from "./Vinyl";

/**
 * Nút icon + màn xem live: phát đúng bài đang hát trên laptop, tắt tiếng (tiếng đã ra loa).
 * Mở ra thì bắt đầu từ chỗ laptop đang hát, rồi cứ để video chạy tự nhiên, không canh lại giây.
 * Laptop đổi bài thì màn này đổi theo.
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

  /** Chỉ chạy khi mở màn hoặc laptop đổi bài: nạp video mới, bắt đầu từ giây laptop đang hát. */
  function sync() {
    const p = playerRef.current;
    if (!p || !readyRef.current) return;
    const { state: s, elapsed: e } = latest.current;
    if (!s.nowPlaying) {
      p.pauseVideo();
      loadedRef.current = null;
      return;
    }
    if (loadedRef.current !== s.nowPlaying.id) {
      loadedRef.current = s.nowPlaying.id;
      setFailed(false);
      p.loadVideoById({ videoId: s.nowPlaying.videoId, startSeconds: Math.max(0, Math.floor(e)) });
      p.mute();
      return;
    }
    // Cùng bài: để video chạy tự nhiên. Chỉ nghe lệnh Pause / Play của cả nhóm.
    const ps = p.getPlayerState();
    if (s.paused && ps === YT_PLAYING) p.pauseVideo();
    if (!s.paused && ps === YT_PAUSED) p.playVideo();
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
    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      readyRef.current = false;
      loadedRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // Chỉ khi laptop đổi bài hoặc có người bấm Pause / Play
  useEffect(() => {
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.nowPlaying?.id, state.paused]);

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
        <div className="live__frame">
          <div ref={hostRef} />
          {(!song || failed) && (
            <div className="live__msg">
              {song ? "This video can't be shown here." : "Add a song to start the party."}
            </div>
          )}
        </div>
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
