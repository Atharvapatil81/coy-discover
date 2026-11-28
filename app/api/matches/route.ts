import { getMatches } from "../../../lib/discover";
import { errorResponse, json } from "../../../lib/http";
import { readDb } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** GET /matches: the logged-in user's mutual matches, newest first. */
export async function GET() {
  try {
    const matches = await readDb((db) => getMatches(db, db.currentUserId));
    return json({ matches });
  } catch (err) {
    return errorResponse(err);
  }
}
