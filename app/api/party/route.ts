import { NextResponse } from "next/server";
import { ConfigError, readState, runAction } from "@/lib/server/db";
import { PartyError } from "@/lib/party";
import type { PartyAction } from "@/lib/types";

export const dynamic = "force-dynamic";

const ACTIONS = new Set(["add", "remove", "jump", "move", "skip", "pause", "progress", "ended", "score"]);

function fail(error: unknown, fallbackStatus = 500) {
  if (error instanceof ConfigError) return NextResponse.json({ error: error.message }, { status: 503 });
  if (error instanceof PartyError) return NextResponse.json({ error: error.message }, { status: 400 });
  console.error(error);
  return NextResponse.json({ error: "Something went wrong. Try again." }, { status: fallbackStatus });
}

/** Lấy state hiện tại. Kèm serverTime để máy khách tính thanh tiến trình cho đúng. */
export async function GET() {
  try {
    const state = await readState();
    return NextResponse.json(
      { state, serverTime: Date.now() },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    return fail(e);
  }
}

/** Gửi một lệnh: { type: "add" | "remove" | ... } */
export async function POST(req: Request) {
  let action: PartyAction;
  try {
    const body = await req.json();
    if (!body || typeof body !== "object" || !ACTIONS.has(body.type)) {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
    action = body as PartyAction;
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  try {
    const state = await runAction(action);
    return NextResponse.json({ state, serverTime: Date.now() }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}
