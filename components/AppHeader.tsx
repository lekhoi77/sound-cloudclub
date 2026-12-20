"use client";

import Link from "next/link";
import { Vinyl } from "./Vinyl";
import { LiveButton } from "./LiveView";

/** Thanh đầu trang: logo + tên quán (bấm về Home) và nút Live xem video đang phát trên laptop. */
export function AppHeader() {
  return (
    <header className="app-header">
      <Link href="/home" className="app-header__brand" aria-label="Sound & Cloud club, back to home">
        <Vinyl size="sm" />
        <span>
          Sound &amp; Cloud
          <br />
          club
        </span>
      </Link>
      <LiveButton header />
    </header>
  );
}
