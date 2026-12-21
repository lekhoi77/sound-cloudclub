/**
 * Chấm điểm hát không cần giai điệu chuẩn của bài.
 * Mỗi ~40ms nhận một khung âm thanh (độ lớn, tần số, độ rõ của cao độ) và gom lại thành 3 thứ:
 *  1. Hát nhiều hay ít: tỉ lệ thời gian có giọng hát trong lúc bài chạy.
 *  2. Đúng tông: giọng lệch bao nhiêu so với nốt nhạc gần nhất (không cần biết bài).
 *  3. Giọng ổn định: giữ nốt vững, ít run lệch.
 * Điểm thô được kéo lên thang 52–99 như máy karaoke để người hát vui.
 */

export type ScoreResult = {
  score: number;
  /** Phần trăm thời gian có giọng hát (0–100) */
  singing: number;
  intonation: number;
  stability: number;
};

const MIN_SONG_SECONDS = 30;
const MIN_VOICED_RATIO = 0.06;
const FLOOR_WINDOW = 750; // ~30 giây ở 25 khung/giây
const MIN_RMS = 0.02;

const cents = (freq: number) => 1200 * Math.log2(freq / 440);

/** Độ lệch (cent) so với nốt nhạc gần nhất: 0–50 */
export function centsOffNote(freq: number) {
  const m = ((cents(freq) % 100) + 100) % 100;
  return Math.min(m, 100 - m);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class Scorer {
  private total = 0;
  private voiced = 0;
  private intonationSum = 0;
  private steady = 0;
  private wobble = 0;
  private prevCents: number | null = null;
  private recent: number[] = [];
  private floor = 0.01;
  private tick = 0;

  /** Ngưỡng độ lớn hiện tại: giọng hát phải to hơn tiếng nền ~2,5 lần */
  threshold() {
    return Math.max(MIN_RMS, this.floor * 2.5);
  }

  /** Trả về true nếu khung này được tính là có giọng hát */
  push(rms: number, freq: number, clarity: number, dt: number): boolean {
    this.total += dt;

    // Tiếng nền = phân vị 10% của 30 giây gần nhất (lúc ngắt hơi, đoạn nhạc dạo)
    this.recent.push(rms);
    if (this.recent.length > FLOOR_WINDOW) this.recent.shift();
    if (++this.tick % 25 === 0 && this.recent.length >= 75) {
      const sorted = [...this.recent].sort((a, b) => a - b);
      // trần 0,03: hát liền không nghỉ thì tiếng nền ước lượng không được leo theo giọng hát
      this.floor = Math.min(0.03, sorted[Math.floor(sorted.length * 0.1)]);
    }

    const voiced = rms > this.threshold() && clarity > 0.88 && freq > 70 && freq < 1100;
    if (!voiced) {
      this.prevCents = null;
      return false;
    }
    this.voiced += dt;
    this.intonationSum += clamp(1 - (centsOffNote(freq) - 8) / 30, 0, 1) * dt;

    const c = cents(freq);
    if (this.prevCents !== null) {
      const d = Math.abs(c - this.prevCents);
      if (d < 35) this.steady += dt;
      else if (d < 100) this.wobble += dt; // >=100 cent là chuyển nốt, không tính
    }
    this.prevCents = c;
    return true;
  }

  /** Thời gian đã tính (giây) */
  get seconds() {
    return this.total;
  }

  /** `minSeconds`: bài thật cần ít nhất 30 giây; điểm tạm thời / thử mic dùng ngưỡng ngắn hơn */
  result(minSeconds = MIN_SONG_SECONDS): ScoreResult | null {
    if (this.total < minSeconds) return null;
    const ratio = this.voiced / this.total;
    if (ratio < MIN_VOICED_RATIO) return null;
    const part = clamp(ratio / 0.4, 0, 1);
    const intonation = this.intonationSum / this.voiced;
    const pairs = this.steady + this.wobble;
    const stability = pairs > 0 ? this.steady / pairs : 0;
    const raw = 0.3 * part + 0.5 * intonation + 0.2 * stability;
    return {
      score: Math.round(clamp(52 + 47 * raw, 0, 99)),
      singing: Math.round(ratio * 100),
      intonation: Math.round(intonation * 100),
      stability: Math.round(stability * 100),
    };
  }
}
