import { DiscoverError, recordSwipe } from "../../../lib/discover";
import { errorResponse, json } from "../../../lib/http";
import { updateDb } from "../../../lib/store";

export const dynamic = "force-dynamic";

/**
 * POST /swipe  body: { "profileId": string, "action": "like" | "pass" }
 * 200 { matched: false } | { matched: true, match: { profile, matchedAt } }
 */
export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new DiscoverError(400, "invalid_json", "Request body must be JSON.");
    }
    if (typeof body !== "object" || body === null) {
      throw new DiscoverError(400, "invalid_json", "Request body must be a JSON object.");
    }
    const { profileId, action } = body as Record<string, unknown>;
    const result = await updateDb((db) => recordSwipe(db, db.currentUserId, profileId, action));
    return json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
