import { getFeed } from "../../../lib/discover";
import { errorResponse, json } from "../../../lib/http";
import { readDb } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** GET /feed: profiles the logged-in user hasn't swiped on yet. */
export async function GET() {
  try {
    const profiles = await readDb((db) => getFeed(db, db.currentUserId));
    return json({ profiles });
  } catch (err) {
    return errorResponse(err);
  }
}
