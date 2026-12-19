import { NextResponse } from "next/server";
import { SearchError, searchSongs } from "@/lib/server/youtube";
import { ConfigError } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** GET /api/search?q=nang tho  hoặc  ?q=https://youtu.be/... */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  try {
    const result = await searchSongs(q);
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof SearchError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ConfigError) return NextResponse.json({ error: e.message }, { status: 503 });
    console.error(e);
    return NextResponse.json({ error: "Search failed. Try again." }, { status: 500 });
  }
}
