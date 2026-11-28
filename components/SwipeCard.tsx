"use client";

import { animate, motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { forwardRef, useImperativeHandle, useRef } from "react";
import type { PublicProfile } from "../lib/types";

export type Direction = "left" | "right";
export interface SwipeCardHandle {
  swipe: (dir: Direction) => void;
}

const SWIPE_DISTANCE = 110; // px dragged before release counts as a swipe
const SWIPE_VELOCITY = 600; // px/s flick that counts as a swipe even if short
const EXIT_X = 560;

interface Props {
  profile: PublicProfile;
  onSwiped: (dir: Direction) => void;
}

const SwipeCard = forwardRef<SwipeCardHandle, Props>(function SwipeCard({ profile, onSwiped }, ref) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-320, 0, 320], [-16, 0, 16]);
  const likeOpacity = useTransform(x, [24, SWIPE_DISTANCE], [0, 1]);
  const nopeOpacity = useTransform(x, [-SWIPE_DISTANCE, -24], [1, 0]);
  const exiting = useRef(false);

  async function flyOut(dir: Direction) {
    if (exiting.current) return;
    exiting.current = true;
    await animate(x, dir === "right" ? EXIT_X : -EXIT_X, { duration: 0.28, ease: [0.4, 0, 1, 1] });
    onSwiped(dir);
  }

  useImperativeHandle(ref, () => ({ swipe: (dir) => void flyOut(dir) }));

  function handleDragEnd(_: unknown, info: PanInfo) {
    const { offset, velocity } = info;
    if (offset.x > SWIPE_DISTANCE || (velocity.x > SWIPE_VELOCITY && offset.x > 0)) void flyOut("right");
    else if (offset.x < -SWIPE_DISTANCE || (velocity.x < -SWIPE_VELOCITY && offset.x < 0)) void flyOut("left");
    else animate(x, 0, { type: "spring", stiffness: 500, damping: 32 });
  }

  const place = [profile.college, profile.city].filter(Boolean).join(" · ");

  return (
    <motion.article
      className="card"
      style={{ x, rotate }}
      drag="x"
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      // No opacity fade: if animations are throttled (background tab, battery saver) the card
      // must still be fully visible rather than stuck half-transparent.
      initial={{ scale: 0.95, y: 10 }}
      animate={{ scale: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      whileTap={{ cursor: "grabbing" }}
      aria-label={`${profile.name}, ${profile.age}`}
    >
      <div className="card__media">
        <img className="card__photo" src={profile.photo} alt="" draggable={false} />
        {place && <span className="card__place">📍 {place}</span>}

        <motion.div className="stamp stamp--like" style={{ opacity: likeOpacity }} aria-hidden="true">
          LIKE
        </motion.div>
        <motion.div className="stamp stamp--nope" style={{ opacity: nopeOpacity }} aria-hidden="true">
          PASS
        </motion.div>
      </div>

      <div className="card__info">
        <h2 className="card__name">
          {profile.name} <span className="card__age">{profile.age}</span>
        </h2>
        <p className="card__bio">{profile.bio}</p>
        <ul className="chips" aria-label="Interests">
          {profile.interests.map((i) => (
            <li key={i} className="chip">
              {i}
            </li>
          ))}
        </ul>
      </div>
    </motion.article>
  );
});

export default SwipeCard;
