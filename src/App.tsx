import { ThemeToggle, useTheme } from "./components/ThemeToggle";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { MapPanel } from "./components/MapPanel";
import { BY_ID } from "./content/places";
import { TABS } from "./components/Tabs";
import { Logo } from "./components/Logo";
import { NavIcon } from "./components/icons";
import { ALIASES, NAV, PHONE, isTab, labelOf, type TabId } from "./nav";
import { allKinds } from "./map/kinds";
import type { CircuitId } from "./content/places";

const fromHash = (): TabId => { const h = location.hash.slice(1); return isTab(h) ? h : ALIASES[h] ?? "note"; };
/** an old address like #stays opens Essentials and scrolls to that section */
const scrollToAlias = () => { const h = location.hash.slice(1); if (ALIASES[h]) setTimeout(() => document.getElementById(h)?.scrollIntoView({ block: "start" }), 60); };
const TABBAR = NAV[0].items;
/** phone: the map alone (the sheet is down), or the sheet half way or high over it */
type Snap = "map" | "half" | "full";
const SNAPS: Snap[] = ["map", "half", "full"];

/**
 * The tab bar as a floating capsule of glass, with a lens that slides to the open item.
 * In the panel on wide screens; on a phone it floats over everything, with the map in the middle.
 */
function GlassNav({ items, active, onPick, className }: { items: { id: string; label: string }[]; active: number; onPick(id: string): void; className: string }) {
  return (
    <nav className={"glassnav " + className} aria-label="Sections" style={{ ["--n" as string]: items.length, ["--i" as string]: Math.max(0, active) }}>
      {active >= 0 && <span className="glassnav-lens" aria-hidden="true" />}
      {items.map((t, i) => (
        <a key={t.id} href={`#${t.id}`} className={(i === active ? "on" : "") + (t.id === "map" ? " is-map" : "")} aria-current={i === active ? "page" : undefined}
          onClick={(e) => { e.preventDefault(); onPick(t.id); }}>
          <NavIcon id={t.id} size={t.id === "map" ? 26 : 24} />
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}
const PHONE_BAR = [TABBAR[0], TABBAR[1], { id: "map", label: "Map" }, TABBAR[2], { id: "gems", label: "Gems" }];

export default function App() {
  const [tab, setTab] = useState<TabId>(fromHash);
  const [selected, setSelected] = useState<string | null>(null);
  const [kinds, setKinds] = useState<Set<string>>(allKinds);
  const [circuit, setCircuit] = useState<CircuitId | null>(null);
  // the full map (desktop): the panel steps aside; Escape or the same button brings it back
  const [full, setFull] = useState(false);
  // phone: the map comes first; the pages rise over it as a sheet, half way or high
  const [snap, setSnap] = useState<Snap>(() => (matchMedia(PHONE).matches ? "map" : "half"));
  const [dragH, setDragH] = useState<number | null>(null);
  const panel = useRef<HTMLElement>(null);
  const content = useRef<HTMLElement>(null);
  const phone = () => matchMedia(PHONE).matches;

  useEffect(() => {
    const on = () => { setTab(fromHash()); scrollToAlias(); };
    addEventListener("hashchange", on);
    scrollToAlias();
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => { content.current?.scrollTo({ top: 0 }); }, [tab]);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [full]);

  const go = (id: TabId) => {
    if (location.hash.slice(1) !== id) history.pushState(null, "", `#${id}`);
    setTab(id);
    if (snap === "map") setSnap("half");
  };
  const showOnMap = (id: string) => { setSelected(id); if (phone()) setSnap("map"); };
  const openPlace = (id: string) => { setSelected(id); go(BY_ID[id]?.type === "pass" || BY_ID[id]?.type === "peak" ? "passes" : "villages"); if (phone()) setSnap("half"); };

  // dragging the sheet by its grabber or header: it follows the finger, then settles on the nearest resting height
  const drag = useRef<{ y: number; h: number; moved: boolean } | null>(null);
  const onDown = (e: RPointerEvent) => {
    if (!phone() || !panel.current || (e.target as HTMLElement).closest("button:not(.grab), a")) return;
    drag.current = { y: e.clientY, h: panel.current.getBoundingClientRect().height, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = d.y - e.clientY;
    if (Math.abs(dy) > 4) d.moved = true;
    if (d.moved) setDragH(Math.max(0, Math.min(innerHeight - 40, d.h + dy)));
  };
  const onUp = (e: RPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) { setSnap(snap === "half" ? "full" : "half"); return; }
    const h = d.h + (d.y - e.clientY);
    const heights = SNAPS.map(sheetPx);
    let best = 0;
    heights.forEach((v, i) => { if (Math.abs(v - h) < Math.abs(heights[best] - h)) best = i; });
    setSnap(SNAPS[best]); setDragH(null);
  };

  const [theme, toggleTheme] = useTheme();
  const Tab = TABS[tab];
  const inBar = TABBAR.some((t) => t.id === tab);
  return (
    <div className={"app shell" + (full ? " full" : "") + (dragH != null ? " dragging" : "")} data-snap={snap}>
      <aside className="map-col" aria-label="Circuit map">
        <MapPanel full={full} onFull={() => setFull((f) => !f)} kinds={kinds} onKinds={setKinds} selected={selected} circuit={circuit} onCircuit={setCircuit} onSelect={setSelected} onOpenPlace={(id) => { openPlace(id); setFull(false); }} />
      </aside>

      <section className="panel" ref={panel} aria-label="Guide" style={dragH != null ? { height: dragH } : undefined}>
        <header className="panel-head" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <button type="button" className="grab" aria-label={snap === "full" ? "Lower the panel" : "Raise the panel"} />
          {inBar ? (
            <a href="#note" className="panel-logo" onClick={(e) => { e.preventDefault(); go("note"); }} aria-label="Project Altitude, home"><Logo /></a>
          ) : (
            <button type="button" className="panel-back" onClick={() => history.length > 1 ? history.back() : go("note")}>
              <svg viewBox="0 0 12 20" width="11" height="18" aria-hidden="true"><path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              Back
            </button>
          )}
          <span className="panel-title">{inBar ? "" : labelOf(tab)}</span>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </header>

        <main className="content" ref={content} id="content">
          <div className="content-inner" key={tab}>
            <Tab selected={selected} onPlace={showOnMap} onCircuit={setCircuit} onTab={go} mapKinds={kinds} onMapKinds={setKinds} />
          </div>
        </main>

        <GlassNav className="in-panel" items={TABBAR} active={TABBAR.findIndex((t) => t.id === tab)} onPick={(id) => go(id as TabId)} />
      </section>

      <GlassNav className="on-phone" items={PHONE_BAR}
        active={snap === "map" ? 2 : PHONE_BAR.findIndex((t) => t.id === tab)}
        onPick={(id) => (id === "map" ? setSnap("map") : go(id as TabId))} />
    </div>
  );
}

/** a resting height of the sheet, in px, read from the CSS that defines it */
function sheetPx(s: Snap) {
  const probe = document.createElement("div");
  probe.className = `sheet-probe ${s}`;
  document.body.appendChild(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h;
}
