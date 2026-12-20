"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Đổi màu thanh trình duyệt theo nền của trang: trắng ở Login và Add song, xanh ở các trang còn lại. */
export function ThemeColor() {
  const path = usePathname();
  useEffect(() => {
    const light = path === "/" || path === "/add";
    const color = light ? "#ffffff" : "#272c94";
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", color));
  }, [path]);
  return null;
}
