"use client";

import { useEffect, useState } from "react";

/**
 * Tên nơi đang đứng, chỉ gồm 2 địa danh: phường/thành phố và tỉnh (ví dụ "Bao Loc, Lam Dong").
 * Lấy từ GPS của trình duyệt (hỏi quyền một lần), đổi toạ độ thành tên qua BigDataCloud.
 * Chỉ lưu tên trên máy, không lưu toạ độ, không gửi lên server của app.
 * Không cho phép vị trí hoặc lỗi mạng thì trả về chuỗi rỗng để ẩn dòng này.
 */

const PLACE_KEY = "scc.place";
const PLACE_TTL = 6 * 60 * 60 * 1000;

function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/\b(Province|City|Town|Ward|Commune|District|Thanh pho|Tinh|Phuong|Xa)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

type Reverse = { city?: string; locality?: string; principalSubdivision?: string };

export function useLocationName() {
  const [place, setPlace] = useState("");

  useEffect(() => {
    let cancelled = false;
    try {
      const cached = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as { name: string; at: number } | null;
      if (cached && Date.now() - cached.at < PLACE_TTL) {
        setPlace(cached.name);
        return;
      }
    } catch {
      /* bộ nhớ trình duyệt không dùng được */
    }
    if (!("geolocation" in navigator)) return;

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const url =
            "https://api.bigdatacloud.net/data/reverse-geocode-client" +
            `?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
          const res = await fetch(url);
          if (!res.ok) return;
          const data = (await res.json()) as Reverse;
          const area = plain(data.city || data.locality || "");
          const province = plain(data.principalSubdivision || "");
          const name = [area, province].filter(Boolean).join(", ");
          if (!name || cancelled) return;
          setPlace(name);
          try {
            localStorage.setItem(PLACE_KEY, JSON.stringify({ name, at: Date.now() }));
          } catch {
            /* bỏ qua */
          }
        } catch {
          /* mất mạng: ẩn dòng địa danh */
        }
      },
      () => {
        /* không cho phép vị trí: ẩn dòng địa danh */
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60 * 1000 },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return place;
}
