/** Đọc file .txt: mỗi dòng một link YouTube. Dòng trống, dòng bắt đầu bằng # hoặc không phải link bị bỏ qua. */

export const IMPORT_MAX = 50;
const LINK = /(youtu\.be\/|youtube\.com\/)/i;

export function parseImportText(text: string) {
  const seen = new Set<string>();
  const links: string[] = [];
  let ignored = 0;
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtu\.be|youtube\.com)\/\S+/i);
    if (!m || !LINK.test(m[0])) {
      ignored++;
      continue;
    }
    if (seen.has(m[0])) continue;
    seen.add(m[0]);
    links.push(m[0].startsWith("http") ? m[0] : `https://${m[0]}`);
  }
  return { links: links.slice(0, IMPORT_MAX), ignored, overLimit: Math.max(0, links.length - IMPORT_MAX) };
}
