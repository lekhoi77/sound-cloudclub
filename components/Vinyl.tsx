"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react";
import gsap from "gsap";

/** `spin`: đĩa xoay đều (dùng ở trang Home) */
export function Vinyl({ size = "lg", spin = false }: { size?: "lg" | "sm"; spin?: boolean }) {
  const [w, h] = size === "lg" ? [96, 91] : [32, 30];
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!spin || !ref.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    const tween = gsap.to(el, {
      rotation: 360,
      duration: 5,
      ease: "none",
      repeat: -1,
      transformOrigin: "50% 50%",
    });
    return () => {
      tween.kill();
      gsap.set(el, { clearProps: "transform" });
    };
  }, [spin]);

  return <img ref={ref} src="/illustrations/logo-icon.svg" alt="" width={w} height={h} className="vinyl" />;
}
