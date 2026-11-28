import type { Match, PublicProfile, SwipeAction, SwipeResult } from "./types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, body.error ?? "unknown", body.message ?? "Request failed.");
  }
  return body as T;
}

export const api = {
  feed: () => request<{ profiles: PublicProfile[] }>("/api/feed").then((r) => r.profiles),
  matches: () => request<{ matches: Match[] }>("/api/matches").then((r) => r.matches),
  swipe: (profileId: string, action: SwipeAction) =>
    request<SwipeResult>("/api/swipe", {
      method: "POST",
      body: JSON.stringify({ profileId, action }),
    }),
  reset: () => request<{ ok: true }>("/api/reset", { method: "POST" }),
};
