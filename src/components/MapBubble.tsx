import { useEffect, useMemo, useState } from "react";
import { DEFAULT_REGION, REGIONS } from "../map/data/regions";
import terrain from "../map/data/generated/ladakh-himachal-terrain.jpg";

const region = REGIONS[DEFAULT_REGION];
/** the part of the region the bubble shows: the four circuits, a little room around them */
const VIEW = { w: 75.2, e: 79.9, s: 30.3, n: 35.7 };
const HINT_KEY = "altitude-map-hint-seen";

/**
 * Phone only: a round window onto the map, beside the tab bar (as delivery apps show the live map).
 * The real relief and the four circuits, slowly drifting, with a pulse, a "Map" label and,
 * on a first visit, a short "Tap to open the map" tip. A tap opens the full map.
 */
export function MapBubble({ open, onOpen }: { open: boolean; onOpen(): void }) {
  const lines = useMemo(() => region.data.circuits.map((c) => ({
    id: c.id, color: c.color,
    pts: c.legs.flatMap((l) => l.segments.flatMap((s) => s.coords ?? [])).map(([lon, lat]) => `${lon.toFixed(3)},${(-lat).toFixed(3)}`).join(" "),
  })), []);
  const [b0, b1, b2, b3] = region.data.terrain.bounds;

  // the tip shows once, a moment after the page opens, and only while the map is not already on screen
  const [tip, setTip] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(HINT_KEY)) return;
    const show = setTimeout(() => setTip(true), 1200);
    const hide = setTimeout(() => { setTip(false); localStorage.setItem(HINT_KEY, "1"); }, 6500);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, []);
  const tap = () => { setTip(false); localStorage.setItem(HINT_KEY, "1"); onOpen(); };

  return (
    <div className={"map-bubble" + (open ? " on" : "")}>
      {tip && !open && <span className="map-bubble-tip" role="status">Tap to open the map</span>}
      {/* the same glass as the tab bar: a frosted ring with a specular rim, and the map in it like the tab droplet */}
      <button type="button" className="map-bubble-btn" onClick={tap} aria-label="Open the map" aria-pressed={open}>
        <span className="map-bubble-disc">
          <svg className="map-bubble-map" viewBox={`${VIEW.w} ${-VIEW.n} ${VIEW.e - VIEW.w} ${VIEW.n - VIEW.s}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <g className="map-bubble-drift">
              <image href={terrain} x={b0} y={-b3} width={b2 - b0} height={b3 - b1} preserveAspectRatio="none" />
              {lines.map((l) => (
                <polyline key={l.id} points={l.pts} fill="none" stroke={l.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              ))}
              {/* Leh, where most rides begin */}
              <circle cx="77.58" cy="-34.16" r="0.13" className="map-bubble-you" />
            </g>
          </svg>
          <span className="map-bubble-label">Map</span>
        </span>
        <span className="glassnav-rim" aria-hidden="true" />
      </button>
    </div>
  );
}
