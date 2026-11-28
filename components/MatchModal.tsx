"use client";

import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import type { Match } from "../lib/types";

interface Props {
  match: Match;
  onClose: () => void;
  onViewMatches: () => void;
}

export default function MatchModal({ match, onClose, onViewMatches }: Props) {
  const primary = useRef<HTMLButtonElement>(null);
  // Keep the latest callback in a ref so the effect below runs once per opening. Otherwise a
  // parent re-render (e.g. a toast disappearing) would re-run it and steal focus back.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <motion.div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="match"
        initial={{ scale: 0.8, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 22 }}
      >
        <h2 id="match-title" className="match__title">
          It&apos;s a match!
        </h2>
        <p className="match__text">You and {match.profile.name} liked each other.</p>

        <div className="match__avatars">
          <motion.div
            className="avatar avatar--me"
            initial={{ x: -40, rotate: -12, opacity: 0 }}
            animate={{ x: 0, rotate: -8, opacity: 1 }}
            transition={{ delay: 0.1, type: "spring", stiffness: 260, damping: 18 }}
          >
            You
          </motion.div>
          <motion.img
            className="avatar"
            src={match.profile.photo}
            alt={match.profile.name}
            initial={{ x: 40, rotate: 12, opacity: 0 }}
            animate={{ x: 0, rotate: 8, opacity: 1 }}
            transition={{ delay: 0.1, type: "spring", stiffness: 260, damping: 18 }}
          />
          <motion.span
            className="match__heart"
            aria-hidden="true"
            initial={{ scale: 0 }}
            animate={{ scale: [0, 1.3, 1] }}
            transition={{ delay: 0.35, duration: 0.45 }}
          >
            ♥
          </motion.span>
        </div>

        <button ref={primary} type="button" className="btn btn--primary btn--block" onClick={onClose}>
          Keep swiping
        </button>
        <button type="button" className="btn btn--light btn--block" onClick={onViewMatches}>
          See all matches
        </button>
      </motion.div>
    </motion.div>
  );
}
