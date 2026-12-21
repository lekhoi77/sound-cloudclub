"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import type { ScoreEntry } from "@/lib/types";

const SHOW_MS = 9000;

function praise(score: number) {
  if (score >= 90) return "Superstar!";
  if (score >= 80) return "Great singing!";
  if (score >= 70) return "Nice one!";
  return "Keep going!";
}

/** Điểm hiện to giữa màn laptop khi hết bài, tự ẩn sau vài giây. */
export function ScoreOverlay({ entry }: { entry: ScoreEntry | null }) {
  const [shown, setShown] = useState<ScoreEntry | null>(null);
  const seen = useRef<string | null | undefined>(undefined);
  const numRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Bỏ qua điểm có sẵn lúc mở trang; chỉ hiện điểm mới
  useEffect(() => {
    if (seen.current === undefined) {
      seen.current = entry?.itemId ?? null;
      return;
    }
    if (entry && entry.itemId !== seen.current) {
      seen.current = entry.itemId;
      setShown(entry);
    }
  }, [entry]);

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), SHOW_MS);
    const counter = { v: 0 };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tl = gsap.timeline();
    if (reduce) {
      if (numRef.current) numRef.current.textContent = String(shown.score);
    } else {
      tl.fromTo(cardRef.current, { y: 40, opacity: 0, scale: 0.94 }, { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.6)" }).to(
        counter,
        {
          v: shown.score,
          duration: 1.6,
          ease: "power2.out",
          onUpdate: () => {
            if (numRef.current) numRef.current.textContent = String(Math.round(counter.v));
          },
        },
        0.2,
      );
    }
    return () => {
      clearTimeout(t);
      tl.kill();
    };
  }, [shown]);

  if (!shown) return null;
  return (
    <div className="score-overlay" role="status" onClick={() => setShown(null)}>
      <div ref={cardRef} className="score-overlay__card">
        <p className="score-overlay__who">{shown.by} sang</p>
        <p className="score-overlay__title">{shown.title}</p>
        <p className="score-overlay__score">
          <span ref={numRef}>0</span>
        </p>
        <p className="score-overlay__praise">{praise(shown.score)}</p>
      </div>
    </div>
  );
}
