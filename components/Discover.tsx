"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../lib/api-client";
import type { Match, PublicProfile } from "../lib/types";
import MatchesView from "./MatchesView";
import MatchModal from "./MatchModal";
import SwipeCard, { type Direction, type SwipeCardHandle } from "./SwipeCard";

type Toast = { id: number; text: string; tone: "like" | "pass" | "error" };

export default function Discover() {
  const [view, setView] = useState<"swipe" | "matches">("swipe");
  const [profiles, setProfiles] = useState<PublicProfile[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [matchCount, setMatchCount] = useState(0);
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const cardRef = useRef<SwipeCardHandle>(null);

  const showToast = useCallback((text: string, tone: Toast["tone"]) => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(t);
  }, [toast]);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [feed, matches] = await Promise.all([api.feed(), api.matches()]);
      setProfiles(feed);
      setMatchCount(matches.length);
    } catch {
      setLoadError("Couldn't load profiles. Check your connection and try again.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSwiped = useCallback(
    async (profile: PublicProfile, dir: Direction) => {
      const action = dir === "right" ? "like" : "pass";
      // Optimistically move on to the next card; put this one back if the request fails.
      setProfiles((p) => (p ? p.filter((x) => x.id !== profile.id) : p));
      showToast(action === "like" ? `You liked ${profile.name}` : `Passed on ${profile.name}`, action);

      try {
        const result = await api.swipe(profile.id, action);
        if (result.matched) {
          setNewMatch(result.match);
          setMatchCount((c) => c + 1);
        }
      } catch (err) {
        if (err instanceof ApiError && err.code === "already_swiped") return; // already recorded
        setProfiles((p) => (p ? [profile, ...p.filter((x) => x.id !== profile.id)] : [profile]));
        showToast("Swipe didn't save. Please try again.", "error");
      }
    },
    [showToast],
  );

  // Desktop keyboard shortcuts: ← pass, → like.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (view !== "swipe" || newMatch) return;
      if (e.key === "ArrowRight") cardRef.current?.swipe("right");
      if (e.key === "ArrowLeft") cardRef.current?.swipe("left");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, newMatch]);

  async function resetDemo() {
    try {
      await api.reset();
      setProfiles(null);
      await load();
    } catch {
      showToast("Couldn't reset the demo.", "error");
    }
  }

  if (view === "matches") {
    return <MatchesView onBack={() => setView("swipe")} />;
  }

  const top = profiles?.[0];
  const next = profiles?.[1];

  return (
    <section className="discover">
      <header className="topbar">
        <h1 className="topbar__title">Discover</h1>
        <button type="button" className="pill" onClick={() => setView("matches")}>
          Matches
          {matchCount > 0 && <span className="pill__badge">{matchCount}</span>}
        </button>
      </header>

      <div className="deck">
        {loadError ? (
          <div className="empty">
            <p className="empty__title">Something went wrong</p>
            <p className="empty__text">{loadError}</p>
            <button type="button" className="btn btn--primary" onClick={() => void load()}>
              Retry
            </button>
          </div>
        ) : profiles === null ? (
          <div className="card card--skeleton" aria-busy="true" aria-label="Loading profiles" />
        ) : !top ? (
          <div className="empty">
            <div className="empty__art" aria-hidden="true">✨</div>
            <p className="empty__title">You&apos;re all caught up</p>
            <p className="empty__text">
              You&apos;ve seen everyone for now. New people show up here as they join.
            </p>
            <button type="button" className="btn btn--primary" onClick={() => setView("matches")}>
              See your matches
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => void resetDemo()}>
              Reset demo data
            </button>
          </div>
        ) : (
          <>
            {next && (
              <div className="card card--behind" aria-hidden="true">
                <div className="card__media">
                  <img className="card__photo" src={next.photo} alt="" draggable={false} />
                </div>
              </div>
            )}
            <SwipeCard
              key={top.id}
              ref={cardRef}
              profile={top}
              onSwiped={(dir) => void handleSwiped(top, dir)}
            />
          </>
        )}
      </div>

      <div className="actions" style={profiles !== null && !top ? { visibility: "hidden" } : undefined}>
        <button
          type="button"
          className="action action--pass"
          aria-label="Pass"
          title="Pass (←)"
          disabled={!top}
          onClick={() => cardRef.current?.swipe("left")}
        >
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
        <button
          type="button"
          className="action action--like"
          aria-label="Like"
          title="Like (→)"
          disabled={!top}
          onClick={() => cardRef.current?.swipe("right")}
        >
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
            <path
              d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"
              fill="currentColor"
            />
          </svg>
        </button>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className={`toast toast--${toast.tone}`}
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {newMatch && (
          <MatchModal
            match={newMatch}
            onClose={() => setNewMatch(null)}
            onViewMatches={() => {
              setNewMatch(null);
              setView("matches");
            }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
