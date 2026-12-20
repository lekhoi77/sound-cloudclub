"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { HOME_CROWD_ART } from "@/lib/homeCrowdArt";

const W = 429;
const H = 381;
const STRIPS = 10;

/**
 * Hình đám đông ở Home, chuyển động bằng GSAP:
 * - Vào màn: cả nhóm trồi lên mượt (power3.out).
 * - Sau đó "nhún nhảy" theo sóng: hình chia thành 10 dải dọc, mỗi dải nhún lên xuống
 *   lệch pha một chút nên cả nhóm nhấp nhô như đang nhún theo nhạc, nhưng không bị đứt nét.
 */
export function HomeCrowd() {
  const root = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = root.current;
    if (!svg) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(svg, { y: 70, opacity: 0, duration: 1.1, ease: "power3.out" });
      gsap.utils.toArray<SVGGElement>(".crowd-strip", svg).forEach((el, i) => {
        gsap.fromTo(
          el,
          { y: 0 },
          {
            y: -5,
            duration: 0.75,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
            delay: 1.1 + i * 0.09,
          },
        );
      });
    }, svg);
    return () => ctx.revert();
  }, []);

  const w = W / STRIPS;
  return (
    <svg
      ref={root}
      className="home__crowd"
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="presentation"
      aria-hidden="true"
    >
      <defs>
        <g id="home-crowd-art" dangerouslySetInnerHTML={{ __html: HOME_CROWD_ART }} />
        {Array.from({ length: STRIPS }, (_, i) => (
          <clipPath key={i} id={`home-crowd-strip-${i}`}>
            <rect x={i * w - 1} y={-40} width={w + 2} height={H + 80} />
          </clipPath>
        ))}
      </defs>
      {Array.from({ length: STRIPS }, (_, i) => (
        <g key={i} clipPath={`url(#home-crowd-strip-${i})`}>
          <g className="crowd-strip">
            <use href="#home-crowd-art" />
          </g>
        </g>
      ))}
    </svg>
  );
}
