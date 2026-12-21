"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PitchDetector } from "pitchy";
import { Scorer, type ScoreResult } from "@/lib/score";

const FFT = 2048;
const TICK_MS = 40;

export type MicStatus = "off" | "starting" | "on" | "error";

/**
 * Nghe mic gắn vào laptop (qua soundcard) và chấm điểm từng bài.
 * Tắt hết chống ồn / tự chỉnh âm lượng của trình duyệt để lấy tiếng thô.
 */
export function useMicScore() {
  const [status, setStatus] = useState<MicStatus>("off");
  const [error, setError] = useState("");
  const [level, setLevel] = useState(0);
  const [voiced, setVoiced] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");

  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scorerRef = useRef(new Scorer());
  const countingRef = useRef(false);

  const listDevices = useCallback(async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter((d) => d.kind === "audioinput"));
    } catch {
      /* bỏ qua */
    }
  }, []);

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    setLevel(0);
    setVoiced(false);
  }, []);

  const enable = useCallback(
    async (id?: string) => {
      stop();
      setStatus("starting");
      setError("");
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't use a microphone here.");
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: id ? { exact: id } : undefined,
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 1,
          },
        });
        streamRef.current = stream;
        const track = stream.getAudioTracks()[0];
        setDeviceId(track?.getSettings().deviceId ?? id ?? "");
        const ctx = new AudioContext();
        await ctx.resume();
        ctxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = FFT;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Float32Array(FFT);
        const detector = PitchDetector.forFloat32Array(FFT);
        scorerRef.current = new Scorer();

        let last = performance.now();
        let n = 0;
        let smooth = 0;
        timerRef.current = setInterval(() => {
          analyser.getFloatTimeDomainData(buf);
          let e = 0;
          for (let i = 0; i < FFT; i++) e += buf[i] * buf[i];
          const rms = Math.sqrt(e / FFT);
          const [freq, clarity] = detector.findPitch(buf, ctx.sampleRate);
          const now = performance.now();
          const dt = Math.min(0.2, (now - last) / 1000);
          last = now;
          let isVoiced = false;
          if (countingRef.current) isVoiced = scorerRef.current.push(rms, freq, clarity, dt);
          smooth = Math.max(rms, smooth * 0.8);
          if (++n % 3 === 0) {
            setLevel(Math.min(1, smooth * 3));
            setVoiced(isVoiced);
          }
        }, TICK_MS);

        track?.addEventListener("ended", () => {
          stop();
          setStatus("error");
          setError("The microphone was disconnected.");
        });
        await listDevices();
        setStatus("on");
      } catch (err) {
        stop();
        setStatus("error");
        const name = (err as { name?: string })?.name;
        setError(
          name === "NotAllowedError"
            ? "Microphone access was blocked. Allow it in the address bar, then try again."
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? "No microphone found. Check the soundcard connection."
              : (err as Error)?.message || "Couldn't start the microphone.",
        );
      }
    },
    [listDevices, stop],
  );

  const disable = useCallback(() => {
    stop();
    setStatus("off");
  }, [stop]);

  useEffect(() => stop, [stop]);

  /** Chỉ tính điểm khi bài đang thực sự phát (không tính lúc dừng, đang tải) */
  const setCounting = useCallback((on: boolean) => {
    countingRef.current = on;
  }, []);

  /** Bắt đầu chấm một bài mới */
  const begin = useCallback(() => {
    scorerRef.current = new Scorer();
  }, []);

  /** Kết thúc bài: trả điểm (hoặc null nếu hát quá ít / bài quá ngắn) và chuẩn bị cho bài sau */
  const finish = useCallback((): ScoreResult | null => {
    const r = scorerRef.current.result();
    scorerRef.current = new Scorer();
    return r;
  }, []);

  return { status, error, level, voiced, devices, deviceId, enable, disable, setCounting, begin, finish };
}

export type MicScore = ReturnType<typeof useMicScore>;
