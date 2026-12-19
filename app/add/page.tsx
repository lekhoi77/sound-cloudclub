"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle, MagnifyingGlass, Plus, X } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import type { Song } from "@/lib/types";
import { Vinyl } from "@/components/Vinyl";
import { Marquee } from "@/components/Marquee";

const LINK = /(youtu\.be\/|youtube\.com\/)/i;

/** Màn 6: Add a song */
export default function AddSongPage() {
  const router = useRouter();
  const { ready, name, isQueued, addSong } = useParty();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Song[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [usingMock, setUsingMock] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    if (ready && !name) router.replace("/");
  }, [ready, name, router]);

  // Chỉ tìm khi bấm Enter (hoặc dán link) để đỡ tốn lượt gọi YouTube.
  async function run(q: string) {
    const text = q.trim();
    if (!text) {
      setResults(null);
      setError("");
      return;
    }
    const id = ++reqId.current;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(text)}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (id !== reqId.current) return;
      if (!res.ok) {
        setResults(null);
        setError(data.error ?? "Search failed. Try again.");
        return;
      }
      setResults(data.items ?? []);
      setUsingMock(data.source === "mock");
    } catch {
      if (id === reqId.current) setError("Can't reach the server. Check your Wi-Fi.");
    } finally {
      if (id === reqId.current) setLoading(false);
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
            (document.activeElement as HTMLElement | null)?.blur();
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
              const v = e.target.value;
              setQuery(v);
              if (!v) void run("");
              else if (LINK.test(v)) void run(v);
            }}
            autoComplete="off"
            autoFocus
          />
        </form>

        {loading && <p className="add__status">Searching…</p>}
        {!loading && error && (
          <p className="add__status add__status--error" role="alert">
            {error}
          </p>
        )}
        {!loading && !error && results === null && (
          <p className="add__status">Type a song name and press Enter, or paste a YouTube link.</p>
        )}
        {!loading && !error && results?.length === 0 && (
          <p className="add__status">No karaoke found. Try another name or paste a YouTube link.</p>
        )}
        {!loading && usingMock && results && results.length > 0 && (
          <p className="add__status">Demo results: YOUTUBE_API_KEY isn&apos;t set yet.</p>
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
                        onClick={() => void addSong(song)}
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
