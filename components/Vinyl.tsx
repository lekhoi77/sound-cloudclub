/* eslint-disable @next/next/no-img-element */
export function Vinyl({ size = "lg" }: { size?: "lg" | "sm" }) {
  const [w, h] = size === "lg" ? [96, 91] : [32, 30];
  return <img src="/illustrations/logo-icon.svg" alt="" width={w} height={h} className="vinyl" />;
}
