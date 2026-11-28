import { describe, expect, it } from "vitest";
import { DiscoverError, getFeed, getMatches, recordSwipe } from "../lib/discover";
import { CURRENT_USER_ID as ME, SEEDED_ADMIRER_IDS, createSeedDb } from "../lib/seed";
import type { Db } from "../lib/types";

const NOW = new Date("2026-01-01T12:00:00.000Z");
const later = (mins: number) => new Date(NOW.getTime() + mins * 60_000);

const ADMIRER = SEEDED_ADMIRER_IDS[0];
function nonAdmirer(db: Db): string {
  return db.users.find((u) => u.id !== ME && !SEEDED_ADMIRER_IDS.includes(u.id))!.id;
}

function expectError(fn: () => unknown, status: number, code: string) {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(DiscoverError);
    expect((err as DiscoverError).status).toBe(status);
    expect((err as DiscoverError).code).toBe(code);
    return;
  }
  throw new Error(`expected DiscoverError ${code}`);
}

describe("seed data", () => {
  it("has at least 30 complete profiles plus the logged-in user", () => {
    const db = createSeedDb(NOW);
    const others = db.users.filter((u) => u.id !== ME);
    expect(others.length).toBeGreaterThanOrEqual(30);
    for (const p of others) {
      expect(p.name).toBeTruthy();
      expect(p.age).toBeGreaterThanOrEqual(18);
      expect(p.photo).toMatch(/^https:\/\//);
      expect(p.bio).toBeTruthy();
      expect(p.city || p.college).toBeTruthy();
      expect(p.interests.length).toBeGreaterThan(0);
    }
    expect(new Set(db.users.map((u) => u.id)).size).toBe(db.users.length);
  });

  it("includes some profiles that already like the user", () => {
    const db = createSeedDb(NOW);
    const admirers = db.swipes.filter((s) => s.targetId === ME && s.action === "like");
    expect(admirers.length).toBeGreaterThan(0);
  });
});

describe("getFeed", () => {
  it("returns everyone except the user, before any swipes", () => {
    const db = createSeedDb(NOW);
    const feed = getFeed(db, ME);
    expect(feed).toHaveLength(db.users.length - 1);
    expect(feed.map((p) => p.id)).not.toContain(ME);
  });

  it("never shows a profile again after a like or a pass", () => {
    const db = createSeedDb(NOW);
    const [a, b] = getFeed(db, ME);
    recordSwipe(db, ME, a.id, "like", NOW);
    recordSwipe(db, ME, b.id, "pass", NOW);
    const ids = getFeed(db, ME).map((p) => p.id);
    expect(ids).not.toContain(a.id);
    expect(ids).not.toContain(b.id);
    expect(ids).toHaveLength(db.users.length - 3);
  });

  it("is empty once everyone has been swiped", () => {
    const db = createSeedDb(NOW);
    for (const p of getFeed(db, ME)) recordSwipe(db, ME, p.id, "pass", NOW);
    expect(getFeed(db, ME)).toEqual([]);
  });

  it("is stable across calls", () => {
    const db = createSeedDb(NOW);
    expect(getFeed(db, ME).map((p) => p.id)).toEqual(getFeed(db, ME).map((p) => p.id));
  });
});

describe("privacy: never reveal who liked the user unless it's mutual", () => {
  const ALLOWED_KEYS = ["age", "bio", "city", "college", "id", "interests", "name", "photo"];

  it("feed profiles carry only allow-listed fields", () => {
    const db = createSeedDb(NOW);
    for (const p of getFeed(db, ME)) {
      for (const key of Object.keys(p)) expect(ALLOWED_KEYS).toContain(key);
    }
  });

  it("feed for an admirer and a non-admirer is indistinguishable in shape", () => {
    const db = createSeedDb(NOW);
    const feed = getFeed(db, ME);
    const admirer = feed.find((p) => p.id === ADMIRER)!;
    const other = feed.find((p) => p.id === nonAdmirer(db))!;
    const shape = (o: object) => Object.keys(o).filter((k) => k !== "college").sort();
    expect(shape(admirer)).toEqual(shape(other));
  });

  it("feed order does not depend on incoming likes", () => {
    const withLikes = createSeedDb(NOW);
    const withoutLikes: Db = { ...createSeedDb(NOW), swipes: [] };
    expect(getFeed(withLikes, ME).map((p) => p.id)).toEqual(getFeed(withoutLikes, ME).map((p) => p.id));
  });

  it("an unreciprocated like and a pass return the exact same response", () => {
    const db = createSeedDb(NOW);
    const likeResult = recordSwipe(db, ME, nonAdmirer(db), "like", NOW);
    const passResult = recordSwipe(db, ME, ADMIRER, "pass", NOW);
    expect(likeResult).toEqual({ matched: false });
    expect(passResult).toEqual({ matched: false });
    expect(JSON.stringify(likeResult)).toBe(JSON.stringify(passResult));
  });

  it("passing on an admirer never creates a match or reveals them", () => {
    const db = createSeedDb(NOW);
    recordSwipe(db, ME, ADMIRER, "pass", NOW);
    expect(getMatches(db, ME)).toEqual([]);
  });

  it("one-sided incoming likes never appear in matches", () => {
    const db = createSeedDb(NOW);
    expect(getMatches(db, ME)).toEqual([]);
  });

  it("a pass can't be turned into a like to probe for a match", () => {
    const db = createSeedDb(NOW);
    recordSwipe(db, ME, ADMIRER, "pass", NOW);
    expectError(() => recordSwipe(db, ME, ADMIRER, "like", NOW), 409, "already_swiped");
    expect(getMatches(db, ME)).toEqual([]);
  });

  it("match payload exposes only public profile fields", () => {
    const db = createSeedDb(NOW);
    const result = recordSwipe(db, ME, ADMIRER, "like", NOW);
    expect(result.matched).toBe(true);
    if (!result.matched) return;
    for (const key of Object.keys(result.match.profile)) expect(ALLOWED_KEYS).toContain(key);
    expect(Object.keys(result.match).sort()).toEqual(["matchedAt", "profile"]);
  });
});

describe("recordSwipe", () => {
  it("liking someone who already liked the user creates a match", () => {
    const db = createSeedDb(NOW);
    const result = recordSwipe(db, ME, ADMIRER, "like", NOW);
    expect(result).toEqual({
      matched: true,
      match: { profile: expect.objectContaining({ id: ADMIRER }), matchedAt: NOW.toISOString() },
    });
  });

  it("creates a match when the other person likes back later", () => {
    const db = createSeedDb(NOW);
    const target = nonAdmirer(db);
    expect(recordSwipe(db, ME, target, "like", NOW)).toEqual({ matched: false });
    expect(getMatches(db, ME)).toEqual([]);

    // Simulates the other user swiping on their own device.
    const theirs = recordSwipe(db, target, ME, "like", later(30));
    expect(theirs.matched).toBe(true);

    const matches = getMatches(db, ME);
    expect(matches).toHaveLength(1);
    expect(matches[0].profile.id).toBe(target);
    expect(matches[0].matchedAt).toBe(later(30).toISOString());
  });

  it("persists the swipe in the database", () => {
    const db = createSeedDb(NOW);
    const before = db.swipes.length;
    recordSwipe(db, ME, ADMIRER, "pass", NOW);
    expect(db.swipes).toHaveLength(before + 1);
    expect(db.swipes.at(-1)).toEqual({
      swiperId: ME,
      targetId: ADMIRER,
      action: "pass",
      createdAt: NOW.toISOString(),
    });
  });

  it("rejects a second swipe on the same profile", () => {
    const db = createSeedDb(NOW);
    recordSwipe(db, ME, ADMIRER, "like", NOW);
    expectError(() => recordSwipe(db, ME, ADMIRER, "like", NOW), 409, "already_swiped");
    expect(getMatches(db, ME)).toHaveLength(1);
  });

  it("validates its input", () => {
    const db = createSeedDb(NOW);
    expectError(() => recordSwipe(db, ME, ADMIRER, "superlike", NOW), 400, "invalid_action");
    expectError(() => recordSwipe(db, ME, ADMIRER, undefined, NOW), 400, "invalid_action");
    expectError(() => recordSwipe(db, ME, "", "like", NOW), 400, "invalid_profile_id");
    expectError(() => recordSwipe(db, ME, 42, "like", NOW), 400, "invalid_profile_id");
    expectError(() => recordSwipe(db, ME, ME, "like", NOW), 400, "cannot_swipe_self");
    expectError(() => recordSwipe(db, ME, "nobody", "like", NOW), 404, "profile_not_found");
    expectError(() => recordSwipe(db, "ghost", ADMIRER, "like", NOW), 404, "user_not_found");
  });

  it("does not record anything when validation fails", () => {
    const db = createSeedDb(NOW);
    const before = db.swipes.length;
    try {
      recordSwipe(db, ME, "nobody", "like", NOW);
    } catch {
      /* expected */
    }
    expect(db.swipes).toHaveLength(before);
  });
});

describe("getMatches", () => {
  it("lists only mutual likes, newest first", () => {
    const db = createSeedDb(NOW);
    const [a, b, c] = SEEDED_ADMIRER_IDS;
    recordSwipe(db, ME, a, "like", later(1));
    recordSwipe(db, ME, b, "like", later(5));
    recordSwipe(db, ME, c, "pass", later(6));
    recordSwipe(db, ME, nonAdmirer(db), "like", later(7));

    const matches = getMatches(db, ME);
    expect(matches.map((m) => m.profile.id)).toEqual([b, a]);
    expect(matches[0].matchedAt).toBe(later(5).toISOString());
  });
});
