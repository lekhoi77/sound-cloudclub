"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, MapPin, QrCode } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import { Vinyl } from "@/components/Vinyl";
import { HomeCrowd } from "@/components/HomeCrowd";
import { useLocationName } from "@/lib/useLocation";

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return "";
  return now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
}

/** Màn 2: Homepage */
export default function HomePage() {
  const router = useRouter();
  const { ready, name, state } = useParty();
  const time = useClock();
  const place = useLocationName();

  useEffect(() => {
    if (ready && !name) router.replace("/");
  }, [ready, name, router]);

  const upNext = state.queue.slice(0, 2);

  // Chưa biết đã có tên hay chưa: để trống, tránh nháy trang Home rồi mới về Login
  if (!ready || !name) return <main className="page page--stage" />;

  return (
    <main className="page page--stage">
      <div className="column home">
        <div className="home__top">
          <div className="home__meta-row">
            <Vinyl spin />
            <div className="home__meta">
              {place && (
                <span>
                  <MapPin size={20} aria-hidden="true" />
                  {place}
                </span>
              )}
              <span>
                <Clock size={20} aria-hidden="true" />
                <time suppressHydrationWarning>{time}</time>
              </span>
            </div>
          </div>
          <h1 className="home__title">
            Hello,<span className="home__name">{name}</span>
            <br />
            Welcome to Sound &amp; Cloud club
          </h1>
          <div className="home__party">
            <Link href="/stage" className="btn btn--light">
              Join the party!
            </Link>
            <Link href="/tv" className="btn btn--ghost-inverse btn--wide">
              QR Party
              <QrCode size={20} aria-hidden="true" />
            </Link>
            {state.nowPlaying && (
              <div className="home__now">
                <div className="home__now-label">Current playing</div>
                <div className="home__now-song">{state.nowPlaying.title}</div>
                {upNext.map((s) => (
                  <div key={s.id} className="home__now-next">
                    {s.title}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <HomeCrowd />
      </div>
    </main>
  );
}
