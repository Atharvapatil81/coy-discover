import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as feedGET } from "../app/api/feed/route";
import { GET as matchesGET } from "../app/api/matches/route";
import { POST as resetPOST } from "../app/api/reset/route";
import { POST as swipePOST } from "../app/api/swipe/route";
import { SEEDED_ADMIRER_IDS } from "../lib/seed";

/** Exercises the real route handlers against a JSON database in a temp folder. */

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "coy-test-"));
  process.env.COY_DB_PATH = path.join(dir, "db.json");
});

afterEach(async () => {
  delete process.env.COY_DB_PATH;
  await fs.rm(dir, { recursive: true, force: true });
});

const swipe = (body: unknown) =>
  swipePOST(
    new Request("http://test/api/swipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const feedIds = async () => ((await (await feedGET()).json()).profiles as { id: string }[]).map((p) => p.id);

describe("HTTP API", () => {
  it("GET /feed returns profiles and creates the database from the seed", async () => {
    const res = await feedGET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { profiles } = await res.json();
    expect(profiles.length).toBeGreaterThanOrEqual(30);
    await expect(fs.stat(process.env.COY_DB_PATH!)).resolves.toBeTruthy();
  });

  it("GET /feed response contains no trace of incoming likes", async () => {
    const text = await (await feedGET()).text();
    expect(text).not.toMatch(/swipe|liked|likes|admirer|action|matched/i);
  });

  it("POST /swipe like on an admirer matches; swipes persist on disk", async () => {
    const admirer = SEEDED_ADMIRER_IDS[0];
    const res = await swipe({ profileId: admirer, action: "like" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.matched).toBe(true);
    expect(body.match.profile.id).toBe(admirer);

    // Persistence: a fresh read from disk reflects the swipe and the match.
    const onDisk = JSON.parse(await fs.readFile(process.env.COY_DB_PATH!, "utf8"));
    expect(onDisk.swipes.some((s: { targetId: string }) => s.targetId === admirer)).toBe(true);
    expect(await feedIds()).not.toContain(admirer);
    const { matches } = await (await matchesGET()).json();
    expect(matches.map((m: { profile: { id: string } }) => m.profile.id)).toEqual([admirer]);
  });

  it("POST /swipe returns identical bodies for a pass and an unreciprocated like", async () => {
    const ids = await feedIds();
    const nonAdmirer = ids.find((id) => !SEEDED_ADMIRER_IDS.includes(id))!;
    const likeText = await (await swipe({ profileId: nonAdmirer, action: "like" })).text();
    const passText = await (await swipe({ profileId: SEEDED_ADMIRER_IDS[1], action: "pass" })).text();
    expect(likeText).toBe('{"matched":false}');
    expect(passText).toBe(likeText);
  });

  it("POST /swipe maps errors to status codes", async () => {
    expect((await swipe("not json")).status).toBe(400);
    expect((await swipe(["array"])).status).toBe(400);
    expect((await swipe({ profileId: "p01", action: "maybe" })).status).toBe(400);
    expect((await swipe({ action: "like" })).status).toBe(400);
    expect((await swipe({ profileId: "me", action: "like" })).status).toBe(400);
    expect((await swipe({ profileId: "nope", action: "like" })).status).toBe(404);
    expect((await swipe({ profileId: "p01", action: "pass" })).status).toBe(200);
    const dup = await swipe({ profileId: "p01", action: "like" });
    expect(dup.status).toBe(409);
    expect(await dup.json()).toEqual({ error: "already_swiped", message: expect.any(String) });
  });

  it("handles concurrent swipes without losing writes", async () => {
    const ids = (await feedIds()).slice(0, 10);
    const results = await Promise.all(ids.map((id) => swipe({ profileId: id, action: "pass" })));
    expect(results.every((r) => r.status === 200)).toBe(true);
    const remaining = await feedIds();
    for (const id of ids) expect(remaining).not.toContain(id);
  });

  it("POST /api/reset restores the seed", async () => {
    await swipe({ profileId: SEEDED_ADMIRER_IDS[0], action: "like" });
    expect((await resetPOST()).status).toBe(200);
    expect(await feedIds()).toContain(SEEDED_ADMIRER_IDS[0]);
    expect((await (await matchesGET()).json()).matches).toEqual([]);
  });
});
