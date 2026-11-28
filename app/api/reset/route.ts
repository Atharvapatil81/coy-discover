import { errorResponse, json } from "../../../lib/http";
import { resetDb } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** POST /api/reset: demo helper that restores the seed data. Set ALLOW_RESET=false to disable it. */
export async function POST() {
  if (process.env.ALLOW_RESET === "false") {
    return json({ error: "reset_disabled", message: "Reset is disabled." }, 403);
  }
  try {
    await resetDb();
    return json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
