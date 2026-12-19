"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle, MagnifyingGlass, Plus, X } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import { mockSearch } from "@/lib/mock";
import type { Song } from "@/lib/types";
import { Vinyl } from "@/components/Vinyl";
import { Marquee } from "@/components/Marquee";

/** Màn 6: Add a song */
export default function AddSongPage() {
  const router = useRouter();
  const { ready, name, isQueued, addSong } = useParty();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Song[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ready && !name) router.replace("/");
  }, [ready, name, router]);

  // Mở màn hình là có sẵn gợi ý; tìm khi bấm Enter để đỡ tốn lượt gọi YouTube.
  useEffect(() => {
    void run("");
  }, []);

  async function run(q: string) {
    setLoading(true);
    try {
      setResults(await mockSearch(q));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page page--light">
      <div className="column add">
        <div className="add__head">
          <h1 className="add__title">
            <Vinyl size="sm" />
            Add a song
          </h1>
          <Link href="/stage" className="icon-btn add__close" aria-label="Close">
            <X size={24} />
          </Link>
        </div>

        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            void run(query);
          }}
        >
          <MagnifyingGlass size={16} aria-hidden="true" />
          <label htmlFor="q" className="sr-only">
            Search or paste URL
          </label>
          <input
            id="q"
            type="search"
            enterKeyHint="search"
            placeholder="Search or paste URL"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!e.target.value) void run("");
            }}
            autoComplete="off"
          />
        </form>

        {loading && <p className="add__status">Searching…</p>}
        {!loading && results?.length === 0 && (
          <p className="add__status">No karaoke found. Try another name or paste a YouTube link.</p>
        )}

        <ol className="results" aria-busy={loading}>
          {!loading &&
            results?.map((song, i) => {
              const added = isQueued(song.videoId);
              return (
                <li key={song.videoId} className="result">
                  {song.thumbnail ? (
                    <img className="result__art" src={song.thumbnail} alt="" width={101} height={75} />
                  ) : (
                    <span className="result__art" aria-hidden="true" />
                  )}
                  <div className="result__details">
                    <div className="result__title">
                      <span>{i + 1}.</span>
                      <Marquee text={song.title} />
                    </div>
                    {added ? (
                      <span className="btn result__btn result__btn--added" role="status">
                        <CheckCircle size={16} />
                        Added to queue
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--outline result__btn"
                        onClick={() => addSong(song)}
                      >
                        <Plus size={16} />
                        Add to queue
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
        </ol>
      </div>
    </main>
  );
}
