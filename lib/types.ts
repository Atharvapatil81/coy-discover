export type SwipeAction = "like" | "pass";

/** Internal user record. Only the fields copied by `toPublicProfile` ever leave the server. */
export interface Profile {
  id: string;
  name: string;
  age: number;
  photo: string;
  bio: string;
  city: string;
  college?: string;
  interests: string[];
}

/** A single directional swipe: `swiperId` liked or passed on `targetId`. */
export interface Swipe {
  swiperId: string;
  targetId: string;
  action: SwipeAction;
  createdAt: string;
}

export interface Db {
  version: 1;
  /** No auth in this prototype: one fixed logged-in user. */
  currentUserId: string;
  users: Profile[];
  /** Every user's swipes, including seeded likes from other users. Never sent to the client. */
  swipes: Swipe[];
}

/** The only profile shape the API returns. */
export interface PublicProfile {
  id: string;
  name: string;
  age: number;
  photo: string;
  bio: string;
  city: string;
  college?: string;
  interests: string[];
}

export interface Match {
  profile: PublicProfile;
  matchedAt: string;
}

export type SwipeResult = { matched: false } | { matched: true; match: Match };
