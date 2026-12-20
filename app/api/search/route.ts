import { NextResponse } from "next/server";
import { SearchError, searchSongs } from "@/lib/server/youtube";
import { ConfigError } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** GET /api/search?q=nang tho  hoặc  ?q=https://youtu.be/... */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const q = params.get("q") ?? "";
  const karaoke = params.get("karaoke") !== "0"; // mặc định luôn tìm bản karaoke
  try {
    const result = await searchSongs(q, karaoke);
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof SearchError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ConfigError) return NextResponse.json({ error: e.message }, { status: 503 });
    console.error(e);
    return NextResponse.json({ error: "Search failed. Try again." }, { status: 500 });
  }
}
