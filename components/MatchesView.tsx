"use client";

import { useEffect, useState } from "react";
import { api } from "../lib/api-client";
import type { Match } from "../lib/types";

function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default function MatchesView({ onBack }: { onBack: () => void }) {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api
      .matches()
      .then(setMatches)
      .catch(() => setError(true));
  }, []);

  return (
    <section className="matches">
      <header className="topbar">
        <button type="button" className="back" onClick={onBack} aria-label="Back to Discover">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="topbar__title">Matches</h1>
        <span className="topbar__spacer" />
      </header>

      {error ? (
        <p className="empty__text">Couldn&apos;t load your matches.</p>
      ) : matches === null ? (
        <ul className="match-list" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="match-row match-row--skeleton" />
          ))}
        </ul>
      ) : matches.length === 0 ? (
        <div className="empty">
          <div className="empty__art" aria-hidden="true">💌</div>
          <p className="empty__title">No matches yet</p>
          <p className="empty__text">
            When someone you like likes you back, they&apos;ll show up here. Until then, your likes stay
            private.
          </p>
          <button type="button" className="btn btn--primary" onClick={onBack}>
            Keep swiping
          </button>
        </div>
      ) : (
        <ul className="match-list">
          {matches.map((m) => (
            <li key={m.profile.id} className="match-row">
              <img className="match-row__photo" src={m.profile.photo} alt="" />
              <div className="match-row__body">
                <p className="match-row__name">
                  {m.profile.name}, {m.profile.age}
                </p>
                <p className="match-row__meta">
                  {[m.profile.college, m.profile.city].filter(Boolean).join(" · ")}
                </p>
              </div>
              <time className="match-row__time" dateTime={m.matchedAt}>
                {timeAgo(m.matchedAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
