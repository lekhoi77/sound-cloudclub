"use client";

import type { MicScore } from "@/lib/useMicScore";

/**
 * Mic chấm điểm luôn tự bật. Màn chờ (`!compact`): thanh đo, chọn đầu vào soundcard, nút thử 10 giây
 * dành cho người đứng máy laptop. Lúc đang phát (`compact`): chỉ hiện điểm tạm thời hoặc lỗi.
 */
export function MicControl({ mic, compact = false }: { mic: MicScore; compact?: boolean }) {
  const on = mic.status === "on";

  if (compact) {
    if (mic.status === "error") {
      return (
        <div className="mic mic--compact">
          <span className="mic__error">Mic scoring is off.</span>
          <button type="button" className="mic__btn" onClick={() => void mic.enable()}>
            Try again
          </button>
        </div>
      );
    }
    return mic.live ? (
      <div className="mic mic--compact">
        <span className="mic__live">Live {mic.live.score}</span>
      </div>
    ) : null;
  }

  return (
    <div className="mic">
      {on && (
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
          <button type="button" className="mic__btn" onClick={mic.startTest} disabled={mic.test.running}>
            {mic.test.running ? `Sing now… ${mic.test.left}s` : "Test mic (10s)"}
          </button>
        </>
      )}
      {mic.status === "starting" && <span className="mic__error">Starting the microphone…</span>}
      {mic.status === "error" && (
        <button type="button" className="mic__btn" onClick={() => void mic.enable()}>
          Try mic again
        </button>
      )}
      {mic.test.done && (
        <p className="mic__result">
          {mic.test.result
            ? `Test score ${mic.test.result.score}. Singing ${mic.test.result.singing}%, in tune ${mic.test.result.intonation}%, steady ${mic.test.result.stability}%.`
            : "Didn't hear any singing. Move the mic closer or turn up the input."}
        </p>
      )}
      {mic.status === "error" && mic.error && <p className="mic__error">{mic.error}</p>}
    </div>
  );
}
