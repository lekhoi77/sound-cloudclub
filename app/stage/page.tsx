"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowsInSimple, ArrowsOutSimple, Plus } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import { NowPlayingCard } from "@/components/NowPlayingCard";
import { AppHeader } from "@/components/AppHeader";
import { QueueList } from "@/components/QueueList";

/**
 * Màn 3: Stage page (thẻ đang phát đầy đủ + hàng chờ)
 * Màn 4: Queue full width (bấm nút mũi tên, thẻ thu gọn)
 * Màn 5: Kéo thả đổi thứ tự (giữ một bài trong hàng chờ)
 */
export default function StagePage() {
  const router = useRouter();
  const { ready, name, state } = useParty();
  const [full, setFull] = useState(false);
  const empty = !state.nowPlaying && state.queue.length === 0;

  useEffect(() => {
    if (ready && !name) router.replace("/");
  }, [ready, name, router]);

  return (
    <main className="page page--stage">
      <div className={`column stage${full ? " stage--full" : ""}`}>
        <AppHeader />
        {empty ? (
          <section className="empty-stage" aria-label="Nothing is playing">
            <h1 className="empty-stage__title">Seem so empty here</h1>
            <img
              className="empty-stage__art"
              src="/illustrations/empty-stage.svg"
              alt=""
              width={339}
              height={320}
            />
          </section>
        ) : (
          <NowPlayingCard compact={full} />
        )}
        <div className="queue-head">
          <h2 className="queue-head__title" style={{ margin: 0, fontWeight: 700 }}>
            Queue({state.queue.length})
            <button
              type="button"
              className="icon-btn"
              onClick={() => setFull((f) => !f)}
              aria-label={full ? "Show full player" : "Expand queue"}
              aria-pressed={full}
            >
              {full ? <ArrowsInSimple size={24} /> : <ArrowsOutSimple size={24} />}
            </button>
          </h2>
          <Link href="/add" className="btn btn--ghost-inverse">
            <Plus size={16} />
            Add song
          </Link>
        </div>
        {!empty && <QueueList mode={full ? "full" : "stage"} />}
      </div>
    </main>
  );
}
