"use client";

import { useState } from "react";
import Discover from "../components/Discover";
import TabBar, { type Tab } from "../components/TabBar";

export default function App() {
  const [tab, setTab] = useState<Tab>("discover");

  return (
    <div className="shell">
      <main className="screen">
        {/* Home is intentionally blank: it stands in for Coy's existing experience. */}
        {tab === "home" ? <div className="home" aria-label="Home" /> : <Discover />}
      </main>
      <TabBar active={tab} onChange={setTab} />
    </div>
  );
}
