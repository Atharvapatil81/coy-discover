import { NextResponse } from "next/server";
import { DiscoverError } from "./discover";

const NO_STORE = { "Cache-Control": "no-store" };

export function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof DiscoverError) {
    return json({ error: err.code, message: err.message }, err.status);
  }
  console.error(err);
  return json({ error: "internal_error", message: "Something went wrong." }, 500);
}
