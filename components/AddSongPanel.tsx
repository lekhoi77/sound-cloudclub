"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle, DownloadSimple, MagnifyingGlass, Plus, X } from "@phosphor-icons/react";
import { useParty } from "@/lib/store";
import type { Song } from "@/lib/types";
import { Vinyl } from "@/components/Vinyl";
import { parseImportText } from "@/lib/importList";

const LINK = /(youtu\.be\/|youtube\.com\/)/i;

/** Màn 6: Add a song (bảng trượt từ phải sang, nằm trên Stage) */
export function AddSongPanel({ onClose, active = true }: { onClose: () => void; active?: boolean }) {
  const { isQueued, addSong, refresh } = useParty();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Song[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [usingMock, setUsingMock] = useState(false);
  const reqId = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [karaokeOnly, setKaraokeOnly] = useState(true);
  const [importMsg, setImportMsg] = useState("");
  const [importing, setImporting] = useState(false);
  const [detail, setDetail] = useState<Song | null>(null);

  // Mở xong mới focus vào ô tìm (đợi hiệu ứng trượt kết thúc để khỏi giật)
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 380);
    return () => clearTimeout(t);
  }, [active]);

  // Chỉ tìm khi bấm Enter (hoặc dán link) để đỡ tốn lượt gọi YouTube.
  useEffect(() => {
    if (!detail) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDetail(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail]);

  async function run(q: string, karaoke = karaokeOnly) {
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
      const res = await fetch(`/api/search?q=${encodeURIComponent(text)}${karaoke ? "" : "&karaoke=0"}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (id !== reqId.current) return;
      if (!res.ok) {
        setResults(null);
        setError(data.error ?? "Search failed. Try again.");
        return;
      }
      setResults(data.items ?? []);
      void refresh(); // lấy hàng chờ mới nhất để nút "Added" đúng
      setUsingMock(data.source === "mock");
    } catch {
      if (id === reqId.current) setError("Can't reach the server. Check your Wi-Fi.");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }

  // Nhập danh sách từ file .txt: mỗi dòng một link YouTube, thêm lần lượt theo thứ tự trong file
  async function importFile(file: File) {
    if (file.size > 200_000) {
      setImportMsg("That file is too big. Use a .txt with one YouTube link per line.");
      return;
    }
    const { links, ignored, overLimit } = parseImportText(await file.text());
    if (links.length === 0) {
      setImportMsg("No YouTube links found. Put one link on each line.");
      return;
    }
    setImporting(true);
    let added = 0;
    let dupes = 0;
    let failed = 0;
    for (let i = 0; i < links.length; i++) {
      setImportMsg(`Importing ${i + 1} of ${links.length}…`);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(links[i])}`, { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        const song: Song | undefined = res.ok ? data.items?.[0] : undefined;
        if (!song) {
          failed++;
          continue;
        }
        if (isQueued(song.videoId)) {
          dupes++;
          continue;
        }
        const r = await addSong(song, { silent: true });
        if (r.ok) added++;
        else if (/already/i.test(r.error)) dupes++;
        else failed++;
      } catch {
        failed++;
      }
    }
    const parts = [`Added ${added} song${added === 1 ? "" : "s"}`];
    if (dupes) parts.push(`${dupes} already in the queue`);
    if (failed) parts.push(`${failed} couldn't be added`);
    if (ignored) parts.push(`${ignored} line${ignored === 1 ? "" : "s"} skipped`);
    if (overLimit) parts.push(`${overLimit} over the limit of 50`);
    setImportMsg(`${parts.join(", ")}.`);
    setImporting(false);
  }

  return (
    <div className="page page--panel">
      <div className="column add">
        <div className="add__head">
          <h1 className="add__title">
            <Vinyl size="sm" />
            Add a song
            <button
              type="button"
              className="icon-btn add__import"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              aria-label="Import a .txt list of YouTube links (one link per line)"
              title="Import a .txt list (one YouTube link per line)"
            >
              <DownloadSimple size={24} />
            </button>
          </h1>
          <button type="button" className="icon-btn add__close" aria-label="Close" onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        <div className="search-row search-row--sticky">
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
            ref={inputRef}
          />
        </form>
          <button
            type="button"
            role="switch"
            aria-checked={karaokeOnly}
            className="switch"
            onClick={() => {
              const next = !karaokeOnly;
              setKaraokeOnly(next);
              if (query.trim() && results !== null) void run(query, next);
            }}
          >
            <span className="switch__track" aria-hidden="true">
              <span className="switch__knob" />
            </span>
            <span className="switch__label">Karaoke only</span>
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".txt,text/plain"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void importFile(f);
          }}
        />
        {importMsg && (
          <p className="add__status" role="status">
            {importMsg}
          </p>
        )}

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
                  <button
                    type="button"
                    className="result__open"
                    onClick={() => setDetail(song)}
                    aria-label={`Show details: ${song.title}`}
                  >
                    {song.thumbnail ? (
                      <img className="result__art" src={song.thumbnail} alt="" width={101} height={75} />
                    ) : (
                      <span className="result__art" aria-hidden="true" />
                    )}
                  </button>
                  <div className="result__details">
                    <button type="button" className="result__title" onClick={() => setDetail(song)}>
                      <span>{i + 1}.</span>
                      <span className="result__text">{song.title}</span>
                    </button>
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

      {detail &&
        createPortal(
        <div className="sheet" role="presentation" onClick={() => setDetail(null)}>
          <div
            className="sheet__card"
            role="dialog"
            aria-modal="true"
            aria-label={detail.title}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="icon-btn sheet__close" aria-label="Close" onClick={() => setDetail(null)}>
              <X size={24} />
            </button>
            {detail.thumbnail ? (
              <img className="sheet__art" src={detail.thumbnail} alt="" />
            ) : (
              <span className="sheet__art" aria-hidden="true" />
            )}
            <p className="sheet__title">{detail.title}</p>
            {isQueued(detail.videoId) ? (
              <span className="btn result__btn result__btn--added sheet__btn" role="status">
                <CheckCircle size={16} />
                Added to queue
              </span>
            ) : (
              <button
                type="button"
                className="btn btn--outline result__btn sheet__btn"
                onClick={() => void addSong(detail)}
              >
                <Plus size={16} />
                Add to queue
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
