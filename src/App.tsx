import { ThemeToggle, useTheme } from "./components/ThemeToggle";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type UIEvent } from "react";
import { MapPanel } from "./components/MapPanel";
import { BY_ID } from "./content/places";
import { TABS } from "./components/Tabs";
import { Logo } from "./components/Logo";
import { GlassNav } from "./components/GlassNav";
import { MapBubble } from "./components/MapBubble";
import { ALIASES, NAV, PHONE, isTab, labelOf, type TabId } from "./nav";
import { allKinds } from "./map/kinds";
import type { CircuitId } from "./content/places";

const fromHash = (): TabId => { const h = location.hash.slice(1); return isTab(h) ? h : ALIASES[h] ?? "note"; };
/** an old address like #stays opens Essentials and scrolls to that section */
const scrollToAlias = () => { const h = location.hash.slice(1); if (ALIASES[h]) setTimeout(() => document.getElementById(h)?.scrollIntoView({ block: "start" }), 60); };
const TABBAR = NAV[0].items;
/** phone: the map alone (the sheet is down), or the sheet half way or high over it */
type Snap = "map" | "open";

/** phone: the four tabs in the capsule; the map is its own round bubble beside it */
const PHONE_BAR = [TABBAR[0], TABBAR[1], TABBAR[2], { id: "gems", label: "Gems" }];

export default function App() {
  const [tab, setTab] = useState<TabId>(fromHash);
  const [selected, setSelected] = useState<string | null>(null);
  const [kinds, setKinds] = useState<Set<string>>(allKinds);
  const [circuit, setCircuit] = useState<CircuitId | null>(null);
  // the main map's style, for the phone's map bubble
  const [sat, setSat] = useState(false);
  // the full map (desktop): the panel steps aside; Escape or the same button brings it back
  const [full, setFull] = useState(false);
  // phone: the map comes first; the pages rise over it as a sheet, half way or high
  const [snap, setSnap] = useState<Snap>(() => (matchMedia(PHONE).matches && location.hash.length < 2 ? "map" : "open"));
  // (a link that names a page, such as a shared #guide, opens on that page instead)
  // how far the sheet has been pulled down, while a finger is on it
  const [dragY, setDragY] = useState<number | null>(null);
  const panel = useRef<HTMLElement>(null);
  // the tab bar shrinks to icons while the page scrolls down, and comes back on the way up (as on iOS)
  const [mini, setMini] = useState(false);
  const lastTop = useRef(0);
  const onScroll = (e: UIEvent<HTMLElement>) => {
    const top = e.currentTarget.scrollTop, d = top - lastTop.current;
    if (Math.abs(d) < 6) return;
    setMini(d > 0 && top > 80);
    lastTop.current = top;
  };
  const content = useRef<HTMLElement>(null);
  const phone = () => matchMedia(PHONE).matches;

  useEffect(() => {
    const on = () => { setTab(fromHash()); scrollToAlias(); };
    addEventListener("hashchange", on);
    scrollToAlias();
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => { content.current?.scrollTo({ top: 0 }); lastTop.current = 0; setMini(false); }, [tab]);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [full]);

  const go = (id: TabId) => {
    if (location.hash.slice(1) !== id) history.pushState(null, "", `#${id}`);
    setTab(id);
    if (snap === "map") setSnap("open");
  };
  const showOnMap = (id: string) => { setSelected(id); if (phone()) setSnap("map"); };
  const openPlace = (id: string) => { setSelected(id); go(BY_ID[id]?.type === "pass" || BY_ID[id]?.type === "peak" ? "passes" : "villages"); if (phone()) setSnap("open"); };

  // the sheet is pulled down by its grabber or header; past a quarter of its height it lets go and the map comes back
  const drag = useRef<{ y: number; h: number; moved: boolean } | null>(null);
  const onDown = (e: RPointerEvent) => {
    if (!phone() || !panel.current || (e.target as HTMLElement).closest("button:not(.grab), a")) return;
    drag.current = { y: e.clientY, h: panel.current.getBoundingClientRect().height, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (Math.abs(dy) > 4) d.moved = true;
    if (d.moved) setDragY(Math.max(0, dy));
  };
  const onUp = (e: RPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    setDragY(null);
    if (!d.moved) { setSnap("map"); return; }   // a tap on the grabber closes it too
    if (e.clientY - d.y > d.h * 0.25) setSnap("map");
  };
  // 0 = the map alone, 1 = the sheet fully up; the map shrinks back and dims in step with it
  const lift = snap === "map" ? 0 : dragY != null && panel.current ? Math.max(0, 1 - dragY / panel.current.offsetHeight) : 1;

  const [theme, toggleTheme] = useTheme();
  const Tab = TABS[tab];
  const inBar = TABBAR.some((t) => t.id === tab);
  return (
    <div className={"app shell" + (full ? " full" : "") + (dragY != null ? " dragging" : "")} data-snap={snap} style={{ ["--lift" as string]: lift }}>
      <aside className="map-col" aria-label="Circuit map">
        <MapPanel full={full} onFull={() => setFull((f) => !f)} kinds={kinds} onKinds={setKinds} selected={selected} circuit={circuit} onCircuit={setCircuit} onSelect={setSelected} onOpenPlace={(id) => { openPlace(id); setFull(false); }} onSatellite={setSat} />
      </aside>

      {/* phone: the dimmed map behind the open sheet; a tap on it goes back to the map */}
      <div className="sheet-scrim" aria-hidden="true" onClick={() => setSnap("map")} />

      <section className="panel" ref={panel} aria-label="Guide" style={dragY != null ? { transform: `translateY(${dragY}px)` } : undefined}>
        <header className="panel-head" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <button type="button" className="grab" aria-label="Close and show the map" />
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

        <main className="content" ref={content} id="content" onScroll={onScroll}>
          <div className="content-inner" key={tab}>
            <Tab selected={selected} onPlace={showOnMap} onCircuit={setCircuit} onTab={go} mapKinds={kinds} onMapKinds={setKinds} />
          </div>
        </main>

        <GlassNav className="in-panel" mini={mini} items={TABBAR} active={TABBAR.findIndex((t) => t.id === tab)} onPick={(id) => go(id as TabId)} />
      </section>

      {/* phone: a band of glass under the tab bar, so what scrolls beneath it softens instead of clashing (iOS's scroll edge effect) */}
      <div className="bottom-veil" aria-hidden="true" />
      <div className={"phone-dock" + (mini && snap !== "map" ? " mini" : "")}>
        <GlassNav className="on-phone" mini={mini && snap !== "map"} items={PHONE_BAR}
          active={snap === "map" ? -1 : PHONE_BAR.findIndex((t) => t.id === tab)}
          onPick={(id) => go(id as TabId)} />
        <MapBubble open={snap === "map"} onOpen={() => setSnap("map")} satellite={sat} circuit={circuit} />
      </div>
    </div>
  );
}
