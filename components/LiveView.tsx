"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Broadcast, MonitorPlay, SpeakerHigh, SpeakerSlash, X } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import {
  loadYouTubeApi,
  YT_BUFFERING,
  YT_CUED,
  YT_ENDED,
  YT_PAUSED,
  YT_PLAYING,
  YT_UNSTARTED,
  type YTPlayer,
} from "@/lib/yt";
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
  const { state, elapsed, screenOffline } = useParty();
  const song = state.nowPlaying;
  const [sound, setSound] = useState(false);
  const soundRef = useRef(false);
  soundRef.current = sound;

  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const loadedRef = useRef<string | null>(null);
  const latest = useRef({ state, elapsed });
  latest.current = { state, elapsed };
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [failed, setFailed] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [mounted, setMounted] = useState(false);
  const tries = useRef(0); // số lần đã giục trình phát chạy lại cho bài này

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
      tries.current = 0;
      setFailed(false);
      setNeedsTap(false);
      p.loadVideoById({ videoId: s.nowPlaying.videoId, startSeconds: Math.max(0, Math.floor(e)) });
      if (!soundRef.current) p.mute();
      return;
    }
    // Cùng bài: để video chạy tự nhiên. Chỉ nghe lệnh Pause / Play của cả nhóm.
    const ps = p.getPlayerState();
    if (s.paused) {
      if (ps === YT_PLAYING || ps === YT_BUFFERING) p.pauseVideo();
      return;
    }
    resume(ps);
  }

  /**
   * Trình phát có thể tự đứng lại: trình duyệt chặn tự phát, tải xong nhưng chưa chạy,
   * hoặc tab bị tạm nghỉ. Giục nó chạy lại vài lần, vẫn không được thì hiện nút để người dùng bấm.
   */
  function resume(ps: number) {
    const p = playerRef.current;
    if (!p || !readyRef.current) return;
    if (ps === YT_PLAYING || ps === YT_BUFFERING || ps === YT_ENDED) return;
    if (ps !== YT_PAUSED && ps !== YT_CUED && ps !== YT_UNSTARTED) return;
    if (tries.current >= 4) {
      setNeedsTap(true);
      return;
    }
    tries.current++;
    if (!soundRef.current) p.mute();
    p.playVideo();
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
            if (!soundRef.current) playerRef.current?.mute();
            sync();
          },
          onStateChange: (e) => {
            if (e.data === YT_PLAYING) {
              tries.current = 0;
              setNeedsTap(false);
              return;
            }
            if (!latest.current.state.paused) resume(e.data);
          },
          onError: () => setFailed(true),
        },
      });
    });
    // Canh chừng: cứ 4 giây, nếu cả nhóm đang phát mà video đứng thì giục chạy lại
    const watchdog = setInterval(() => {
      const p = playerRef.current;
      if (!p || !readyRef.current || latest.current.state.paused) return;
      resume(p.getPlayerState());
    }, 4000);
    return () => {
      cancelled = true;
      clearInterval(watchdog);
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

  function toggleSound() {
    const p = playerRef.current;
    const next = !sound;
    setSound(next);
    if (!p) return;
    if (next) {
      p.unMute();
      p.setVolume(100);
      p.playVideo();
    } else {
      p.mute();
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div className="live" role="dialog" aria-modal="true" aria-label="Live view">
      <div className="live__bar">
        <div className="live__status">
          <Vinyl size="sm" />
          {song ? (state.paused ? "Paused" : "Live on the laptop") : "Nothing is playing"}
        </div>
        <div className="live__actions">
          <button
            type="button"
            className="live__sound"
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Turn the sound off" : "Turn the sound on"}
          >
            {sound ? <SpeakerHigh size={24} weight="fill" /> : <SpeakerSlash size={24} weight="fill" />}
            {sound ? "Sound on" : "Sound off"}
          </button>
          <button type="button" className="icon-btn live__close" onClick={onClose} aria-label="Close live view">
            <X size={28} />
          </button>
        </div>
      </div>

      <div className="live__screen">
        <div className="live__frame">
          <div ref={hostRef} />
          {!failed && song && needsTap && (
            <button
              type="button"
              className="live__tap"
              onClick={() => {
                tries.current = 0;
                setNeedsTap(false);
                const p = playerRef.current;
                if (!soundRef.current) p?.mute();
                p?.playVideo();
              }}
            >
              Tap to play
            </button>
          )}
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
            By <b>{song.addedBy}</b> ·{" "}
            {sound
              ? "Sound on. If the player page is also open, turn this off to avoid an echo."
              : screenOffline
                ? "No screen is playing, so there is no sound yet. Tap Sound off to hear it here."
                : "Muted, the sound plays on the laptop speakers"}
          </p>
        </div>
      )}
    </div>,
    document.body,
  );
}
