"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Chữ đứng yên nếu vừa khung, tự chạy ngang nếu dài hơn khung. */
export function Marquee({ text }: { text: string }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = measureRef.current;
    if (!box || !measure) return;
    const check = () => setOverflow(measure.offsetWidth > box.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(box);
    return () => ro.disconnect();
  }, [text]);

  const duration = `${Math.max(8, Math.round(text.length * 0.28))}s`;

  return (
    <span ref={boxRef} className="marquee" style={{ position: "relative" }}>
      <span
        ref={measureRef}
        aria-hidden="true"
        style={{ position: "absolute", visibility: "hidden", whiteSpace: "nowrap", left: 0, top: 0 }}
      >
        {text}
      </span>
      {overflow ? (
        <span className="marquee__inner" style={{ ["--marquee-duration" as string]: duration }}>
          <span>{text}</span>
          <span aria-hidden="true">{text}</span>
        </span>
      ) : (
        <span>{text}</span>
      )}
    </span>
  );
}
