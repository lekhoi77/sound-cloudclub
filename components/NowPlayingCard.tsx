"use client";

import { FastForward, Pause, Play } from "@phosphor-icons/react";
import { formatTime, useParty } from "@/lib/store";
import { Vinyl } from "./Vinyl";

/** Thẻ "Currently play". compact = bản thu gọn ở màn Queue full width. */
export function NowPlayingCard({ compact = false }: { compact?: boolean }) {
  const { state, skip, togglePause } = useParty();
  const song = state.nowPlaying;

  if (!song) {
    return (
      <section className="now-card now-card--empty" aria-label="Currently playing">
        <div className="now-card__status">
          <Vinyl size="sm" />
          Nothing is playing. Add a song to start the party.
        </div>
      </section>
    );
  }

  const pct = Math.min(100, (state.elapsed / song.duration) * 100);

  return (
    <section className="now-card" aria-label="Currently playing">
      <div className="now-card__info">
        <div className="now-card__meta">
          <div className="now-card__status">
            <Vinyl size="sm" />
            {state.paused ? "Paused" : "Currently play"}
          </div>
          <div className="now-card__by">
            By <b>{song.addedBy}</b>
          </div>
        </div>
        <h2 className="now-card__title">{song.title}</h2>
        {!compact && (
          <div className="progress">
            <div
              className="progress__track"
              role="progressbar"
              aria-label="Song progress"
              aria-valuemin={0}
              aria-valuemax={song.duration}
              aria-valuenow={state.elapsed}
            >
              <div className="progress__fill" style={{ width: `${pct}%` }} />
            </div>
            <span>{formatTime(state.elapsed)}</span>
          </div>
        )}
      </div>
      {!compact && (
        <div className="now-card__controls">
          <button
            type="button"
            className="btn btn--outline btn--pause"
            aria-pressed={state.paused}
            onClick={togglePause}
          >
            {state.paused ? <Play size={16} weight="regular" /> : <Pause size={16} weight="regular" />}
            {state.paused ? "Paused" : "Pause"}
          </button>
          <button type="button" className="btn btn--outline" onClick={skip}>
            <FastForward size={16} />
            Skip
          </button>
        </div>
      )}
    </section>
  );
}
