"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Chữ đứng yên nếu vừa khung, tự chạy ngang nếu dài hơn khung.
 * lines = 2: cho phép xuống tối đa 2 hàng; dài hơn 2 hàng thì chuyển sang 1 hàng chạy ngang.
 */
export function Marquee({ text, lines = 1 }: { text: string; lines?: 1 | 2 }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const flatRef = useRef<HTMLSpanElement>(null); // đo bề ngang khi không xuống hàng
  const wrapRef = useRef<HTMLSpanElement>(null); // đo chiều cao khi được xuống hàng
  const [overflow, setOverflow] = useState(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const flat = flatRef.current;
    if (!box || !flat) return;
    const check = () => {
      if (lines === 2) {
        const wrap = wrapRef.current;
        if (!wrap) return;
        // flat (không xuống hàng) cao đúng 1 hàng
        setOverflow(wrap.offsetHeight > flat.offsetHeight * 2 + 2);
      } else {
        setOverflow(flat.offsetWidth > box.clientWidth + 1);
      }
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(box);
    // Font tải xong làm chữ rộng ra mà khung không đổi: đo lại khi font sẵn sàng và khi bản đo đổi kích thước
    if (wrapRef.current) ro.observe(wrapRef.current);
    ro.observe(flat);
    void document.fonts?.ready.then(check);
    document.fonts?.addEventListener("loadingdone", check);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", check);
    };
  }, [text, lines]);

  const duration = `${Math.max(8, Math.round(text.length * 0.28))}s`;
  const hidden = { position: "absolute", visibility: "hidden", left: 0, top: 0 } as const;
  const wrapped = lines === 2 && !overflow;

  return (
    <span
      ref={boxRef}
      className={`marquee${wrapped ? " marquee--wrap" : ""}`}
      style={{ position: "relative" }}
    >
      <span ref={flatRef} aria-hidden="true" style={{ ...hidden, whiteSpace: "nowrap" }}>
        {text}
      </span>
      {lines === 2 && (
        <>
          <span ref={wrapRef} aria-hidden="true" style={{ ...hidden, width: "100%", whiteSpace: "normal" }}>
            {text}
          </span>
        </>
      )}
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
