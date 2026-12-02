"use client";
import { useEffect, useState } from "react";

type Mode = "system" | "light" | "dark";
export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => { setMode((localStorage.getItem("theme") as Mode) || "system"); }, []);
  function apply(next: Mode) {
    setMode(next);
    const el = document.documentElement;
    if (next === "system") { localStorage.removeItem("theme"); el.removeAttribute("data-theme"); }
    else { localStorage.setItem("theme", next); el.setAttribute("data-theme", next); }
  }
  const order: Mode[] = ["system", "light", "dark"];
  return (
    <button
      onClick={() => apply(order[(order.indexOf(mode) + 1) % 3])}
      aria-label={`Theme: ${mode}. Click to change.`}
      className="h-10 rounded-ui border border-line px-3 text-sm text-muted hover:text-fg"
    >
      {mode === "system" ? "Auto" : mode === "light" ? "Light" : "Dark"}
    </button>
  );
}
