"use client";

import { Microphone, MicrophoneSlash } from "@phosphor-icons/react";
import type { MicScore } from "@/lib/useMicScore";

/** Bật mic chấm điểm và chọn đúng đầu vào soundcard. `compact` = thanh nhỏ lúc đang phát. */
export function MicControl({ mic, compact = false }: { mic: MicScore; compact?: boolean }) {
  const on = mic.status === "on";
  return (
    <div className={`mic${compact ? " mic--compact" : ""}`}>
      {on ? (
        <>
          <span className={`mic__meter${mic.voiced ? " mic__meter--voice" : ""}`} aria-label="Microphone level">
            <span className="mic__bar" style={{ transform: `scaleX(${mic.level})` }} />
          </span>
          {mic.devices.length > 1 && (
            <select
              className="mic__select"
              value={mic.deviceId}
              onChange={(e) => void mic.enable(e.target.value)}
              aria-label="Microphone input"
            >
              {mic.devices.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Input ${i + 1}`}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="mic__btn" onClick={mic.disable} title="Turn off mic scoring">
            <MicrophoneSlash size={18} aria-hidden="true" />
            Scoring on
          </button>
        </>
      ) : (
        <button type="button" className="mic__btn" onClick={() => void mic.enable()} disabled={mic.status === "starting"}>
          <Microphone size={18} aria-hidden="true" />
          {mic.status === "starting" ? "Starting…" : "Turn on mic scoring"}
        </button>
      )}
      {mic.status === "error" && mic.error && <p className="mic__error">{mic.error}</p>}
    </div>
  );
}
