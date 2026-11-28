import type { Db, Match, Profile, PublicProfile, SwipeAction, SwipeResult } from "./types";

/**
 * Discover business logic. Pure functions over a `Db` value, so they are easy to unit-test
 * and independent of how the data is stored.
 *
 * PRIVACY RULE (Coy's core promise): the client must never be able to tell that someone
 * liked the user unless the like is mutual. Concretely:
 *  - profiles are serialised through an explicit allow-list (`toPublicProfile`);
 *  - the feed's order is derived only from user ids, never from who liked whom;
 *  - a pass, and a like that isn't reciprocated, produce byte-identical responses;
 *  - one-sided likes never appear in /matches.
 */

export class DiscoverError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DiscoverError";
  }
}

const VALID_ACTIONS: readonly SwipeAction[] = ["like", "pass"];

export function toPublicProfile(p: Profile): PublicProfile {
  const out: PublicProfile = {
    id: p.id,
    name: p.name,
    age: p.age,
    photo: p.photo,
    bio: p.bio,
    city: p.city,
    interests: [...p.interests],
  };
  if (p.college) out.college = p.college;
  return out;
}

/** FNV-1a: a small, stable hash used to give each user a fixed, like-independent feed order. */
function stableHash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function requireUser(db: Db, userId: string): Profile {
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new DiscoverError(404, "user_not_found", "User not found.");
  return user;
}

function hasLiked(db: Db, fromId: string, toId: string): boolean {
  return db.swipes.some((s) => s.swiperId === fromId && s.targetId === toId && s.action === "like");
}

/** Profiles the user has not swiped on yet, in a stable order that ignores incoming likes. */
export function getFeed(db: Db, userId: string): PublicProfile[] {
  requireUser(db, userId);
  const swiped = new Set(db.swipes.filter((s) => s.swiperId === userId).map((s) => s.targetId));

  return db.users
    .filter((u) => u.id !== userId && !swiped.has(u.id))
    .map((u) => ({ u, rank: stableHash(`${userId}:${u.id}`) }))
    .sort((a, b) => a.rank - b.rank || a.u.id.localeCompare(b.u.id))
    .map(({ u }) => toPublicProfile(u));
}

/**
 * Records a like or pass. Mutates `db`. Returns `{ matched: true, match }` only when this swipe
 * completes a mutual like; every other outcome is exactly `{ matched: false }`.
 */
export function recordSwipe(
  db: Db,
  userId: string,
  targetId: unknown,
  action: unknown,
  now: Date = new Date(),
): SwipeResult {
  requireUser(db, userId);

  if (typeof action !== "string" || !VALID_ACTIONS.includes(action as SwipeAction)) {
    throw new DiscoverError(400, "invalid_action", 'action must be "like" or "pass".');
  }
  if (typeof targetId !== "string" || targetId.trim() === "") {
    throw new DiscoverError(400, "invalid_profile_id", "profileId is required.");
  }
  if (targetId === userId) {
    throw new DiscoverError(400, "cannot_swipe_self", "You can't swipe on yourself.");
  }
  const target = db.users.find((u) => u.id === targetId);
  if (!target) {
    throw new DiscoverError(404, "profile_not_found", "Profile not found.");
  }
  if (db.swipes.some((s) => s.swiperId === userId && s.targetId === targetId)) {
    // Swipes are final: a profile can't be re-swiped (e.g. pass then like to probe for a match).
    throw new DiscoverError(409, "already_swiped", "You've already swiped on this profile.");
  }

  const createdAt = now.toISOString();
  db.swipes.push({ swiperId: userId, targetId, action: action as SwipeAction, createdAt });

  if (action === "like" && hasLiked(db, targetId, userId)) {
    return { matched: true, match: { profile: toPublicProfile(target), matchedAt: createdAt } };
  }
  return { matched: false };
}

/** Mutual matches only, newest first. `matchedAt` is when the second like happened. */
export function getMatches(db: Db, userId: string): Match[] {
  requireUser(db, userId);
  const usersById = new Map(db.users.map((u) => [u.id, u]));

  const likedBy = new Map<string, string>(); // swiperId -> createdAt, for likes aimed at the user
  for (const s of db.swipes) {
    if (s.targetId === userId && s.action === "like") likedBy.set(s.swiperId, s.createdAt);
  }

  const matches: Match[] = [];
  for (const s of db.swipes) {
    if (s.swiperId !== userId || s.action !== "like") continue;
    const theirLikeAt = likedBy.get(s.targetId);
    const profile = usersById.get(s.targetId);
    if (!theirLikeAt || !profile) continue;
    const matchedAt = s.createdAt > theirLikeAt ? s.createdAt : theirLikeAt;
    matches.push({ profile: toPublicProfile(profile), matchedAt });
  }

  return matches.sort((a, b) => b.matchedAt.localeCompare(a.matchedAt));
}
