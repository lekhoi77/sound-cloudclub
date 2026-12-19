"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { useParty } from "@/lib/store";
import { Vinyl } from "@/components/Vinyl";

/**
 * Màn laptop: mở trang này trên laptop nối loa.
 * - Bấm "Start the party" một lần (trình duyệt cần một cú bấm mới cho phát tiếng).
 * - Phát bài đang phát trong hàng chờ, nghe lệnh Pause / Skip từ điện thoại.
 * - Hết bài hoặc video bị chặn thì tự qua bài kế.
 */

type YTPlayer = {
  loadVideoById(id: string): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
};
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      width?: string;
      height?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;

function loadYouTubeApi(): Promise<YTNamespace> {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    if (!document.querySelector("script[data-yt-api]")) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.dataset.ytApi = "1";
      document.head.appendChild(s);
    }
  });
}

export default function TvPage() {
  const { state, send, loaded } = useParty();
  const [started, setStarted] = useState(false);
  const [joinUrl, setJoinUrl] = useState("");
  const [qr, setQr] = useState("");
  const [playerError, setPlayerError] = useState("");

  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const loadedIdRef = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const url = window.location.origin;
    setJoinUrl(url);
    QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: "#272c94", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, []);

  const currentId = state.nowPlaying?.id ?? null;

  const reportEnded = useCallback(
    (itemId: string | null) => {
      if (itemId) void send({ type: "ended", itemId });
    },
    [send],
  );

  // Tạo trình phát sau khi bấm Start
  useEffect(() => {
    if (!started || !hostRef.current) return;
    let cancelled = false;
    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return;
      playerRef.current = new YT.Player(hostRef.current, {
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, controls: 1, rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onReady: () => {
            readyRef.current = true;
            syncPlayer();
          },
          onStateChange: (e) => {
            const s = stateRef.current;
            if (e.data === YT_ENDED) reportEnded(loadedIdRef.current);
            // Người đứng ở laptop bấm dừng / phát trên trình phát YouTube: báo cho mọi người
            if (e.data === YT_PAUSED && !s.paused && s.nowPlaying?.id === loadedIdRef.current) {
              void send({ type: "pause", paused: true });
            }
            if (e.data === YT_PLAYING) {
              setPlayerError("");
              if (s.paused && s.nowPlaying?.id === loadedIdRef.current) void send({ type: "pause", paused: false });
            }
          },
          onError: (e) => {
            // 100: video không còn, 101/150: chủ kênh chặn phát ngoài YouTube
            const failedId = loadedIdRef.current;
            setPlayerError(
              e.data === 101 || e.data === 150
                ? "This video can't be played here. Skipping…"
                : "This video can't be played. Skipping…",
            );
            setTimeout(() => reportEnded(failedId), 2500);
          },
        },
      });
    });
    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      readyRef.current = false;
      loadedIdRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  // Đồng bộ trình phát theo state của server
  const syncPlayer = useCallback(() => {
    const p = playerRef.current;
    if (!p || !readyRef.current) return;
    const s = stateRef.current;
    if (!s.nowPlaying) {
      if (loadedIdRef.current) {
        p.stopVideo();
        loadedIdRef.current = null;
      }
      return;
    }
    if (loadedIdRef.current !== s.nowPlaying.id) {
      loadedIdRef.current = s.nowPlaying.id;
      setPlayerError("");
      p.loadVideoById(s.nowPlaying.videoId);
      if (s.paused) setTimeout(() => p.pauseVideo(), 500);
      return;
    }
    const ps = p.getPlayerState();
    if (s.paused && ps === YT_PLAYING) p.pauseVideo();
    if (!s.paused && ps === YT_PAUSED) p.playVideo();
  }, []);

  useEffect(() => {
    syncPlayer();
  }, [state, syncPlayer]);

  // Báo vị trí phát mỗi 5 giây để điện thoại hiện thanh tiến trình
  useEffect(() => {
    if (!started) return;
    const t = setInterval(() => {
      const p = playerRef.current;
      const id = loadedIdRef.current;
      if (!p || !readyRef.current || !id || p.getPlayerState() !== YT_PLAYING) return;
      void send({
        type: "progress",
        itemId: id,
        elapsed: Math.round(p.getCurrentTime() * 10) / 10,
        duration: Math.round(p.getDuration() * 10) / 10,
      });
    }, 5000);
    return () => clearInterval(t);
  }, [started, send]);

  const idle = !state.nowPlaying;

  return (
    <main className="tv">
      <div className="tv__player" hidden={!started || idle}>
        <div ref={hostRef} />
      </div>

      {(!started || idle) && (
        <section className="tv__idle">
          <div className="tv__intro">
            <div className="tv__brand">
              <Vinyl />
              Sound &amp; Cloud club
            </div>
            <h1 className="tv__title">Scan to pick a song</h1>
            <p className="tv__text">Open your phone camera, scan the code, search a song and tap Add to queue.</p>
            {joinUrl && <p className="tv__url">{joinUrl.replace(/^https?:\/\//, "")}</p>}
            {!started ? (
              <button type="button" className="btn btn--light tv__start" onClick={() => setStarted(true)}>
                Start the party
              </button>
            ) : (
              <p className="tv__text">{loaded ? "Waiting for the first song…" : "Connecting…"}</p>
            )}
            {!started && state.nowPlaying && (
              <p className="tv__text">Up first: {state.nowPlaying.title}</p>
            )}
          </div>
          {qr && <img className="tv__qr" src={qr} alt={`QR code for ${joinUrl}`} width={360} height={360} />}
        </section>
      )}

      {started && currentId && playerError && <div className="tv__error">{playerError}</div>}
    </main>
  );
}
