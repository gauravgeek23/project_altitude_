import { useEffect, useMemo, useState } from "react";
import { DEFAULT_REGION, REGIONS } from "../map/data/regions";

const region = REGIONS[DEFAULT_REGION];
const HINT_KEY = "altitude-map-hint-seen";

/** web-mercator pixels at zoom Z, the same space the satellite tiles are cut in */
const Z = 9;
const WORLD = 256 * 2 ** Z;
const px = (lon: number, lat: number): [number, number] => {
  const s = Math.sin((lat * Math.PI) / 180);
  return [((lon + 180) / 360) * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD];
};
/** home is Leh; the window is a little under a degree across, north of it, where the Nubra road climbs to Khardung La */
const HOME: [number, number] = [77.585, 34.164];
const [HX, HY] = px(...HOME);
// home sits a little below the middle, clear of the "Map" label; the road climbs north out of the frame
const VIEW = { x: HX - 105, y: HY - 112, w: 210, h: 210 };
const inView = ([x, y]: [number, number], pad = 40) => x > VIEW.x - pad && x < VIEW.x + VIEW.w + pad && y > VIEW.y - pad && y < VIEW.y + VIEW.h + pad;

/** roads, rivers and the route, projected once and kept to the window */
function lines(list: [number, number][][]) {
  const out: string[] = [];
  for (const l of list) {
    const p = l.map(([lon, lat]) => px(lon, lat));
    if (p.some((q) => inView(q))) out.push(p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
  }
  return out;
}

/** Esri World Imagery tiles under the window */
const TILE = (x: number, y: number) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${Z}/${y}/${x}`;
const tiles = (() => {
  const t: { x: number; y: number }[] = [];
  for (let x = Math.floor(VIEW.x / 256); x <= Math.floor((VIEW.x + VIEW.w) / 256); x++)
    for (let y = Math.floor(VIEW.y / 256); y <= Math.floor((VIEW.y + VIEW.h) / 256); y++) t.push({ x, y });
  return t;
})();

/**
 * Phone only: a round window onto the map beside the tab bar, drawn minimal, in the manner of the
 * small live map in delivery apps: plain roads, one route running out from home, a home pin.
 * It follows the main map's style: satellite imagery when a satellite basemap is on, otherwise a
 * plain map in grey and white (light) or charcoal (dark). A tap opens the full map.
 */
export function MapBubble({ open, onOpen, satellite, circuit }: { open: boolean; onOpen(): void; satellite: boolean; circuit: string | null }) {
  const data = region.data as typeof region.data & { roads?: { route?: [number, number][][]; trunk?: [number, number][][]; primary?: [number, number][][] }; rivers?: { w: number; c: [number, number][] }[] };
  // in the mountains the only mapped roads are the riding roads themselves; the plains add trunk and primary roads
  const roads = useMemo(() => ({ trunk: lines([...(data.roads?.route ?? []), ...(data.roads?.trunk ?? [])]), primary: lines(data.roads?.primary ?? []) }), []);
  const rivers = useMemo(() => lines((data.rivers ?? []).map((r) => r.c)), []);
  // the route: the picked circuit, or Nubra (out of Leh over Khardung La), the one that runs through this window
  const route = useMemo(() => {
    const c = region.data.circuits.find((x) => x.id === circuit) ?? region.data.circuits.find((x) => /nubra/i.test(x.id + x.name)) ?? region.data.circuits[0];
    const p = c.legs.flatMap((l) => l.segments.flatMap((s) => s.coords ?? [])).map(([lon, lat]) => px(lon, lat));
    // from home outwards, so the colour runs from the far end to home
    const i = p.reduce((b, q, k) => (Math.hypot(q[0] - HX, q[1] - HY) < Math.hypot(p[b][0] - HX, p[b][1] - HY) ? k : b), 0);
    const out = p.slice(i).concat(p.slice(0, i)).filter((q) => inView(q, 80));
    return out.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  }, [circuit]);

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
    <div className={"map-bubble" + (open ? " on" : "") + (satellite ? " sat" : "")}>
      {tip && !open && <span className="map-bubble-tip" role="status">Tap to open the map</span>}
      {/* the same glass as the tab bar: a frosted ring with a specular rim, and the map in it like the tab droplet */}
      <button type="button" className="map-bubble-btn" onClick={tap} aria-label="Open the map" aria-pressed={open}>
        <span className="map-bubble-disc">
          <svg className="map-bubble-map" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="bubble-route" gradientUnits="userSpaceOnUse" x1={HX} y1={VIEW.y} x2={HX} y2={HY}>
                <stop offset="0" className="route-far" />
                <stop offset=".55" className="route-mid" />
                <stop offset="1" className="route-home" />
              </linearGradient>
            </defs>
            <g className="map-bubble-drift">
              <rect className="mb-ground" x={VIEW.x - 200} y={VIEW.y - 200} width={VIEW.w + 400} height={VIEW.h + 400} />
              {satellite && tiles.map((t) => <image key={`${t.x}-${t.y}`} href={TILE(t.x, t.y)} x={t.x * 256} y={t.y * 256} width="256" height="256" />)}
              {!satellite && rivers.map((d, i) => <polyline key={"r" + i} className="mb-river" points={d} />)}
              {roads.primary.map((d, i) => <polyline key={"p" + i} className="mb-road minor" points={d} />)}
              {roads.trunk.map((d, i) => <polyline key={"t" + i} className="mb-road" points={d} />)}
              <polyline className="mb-route-case" points={route} />
              <polyline className="mb-route" points={route} stroke="url(#bubble-route)" />
              <g className="mb-home" transform={`translate(${HX} ${HY})`}>
                <circle r="17" />
                <path d="M-8 1.2 0-6.5 8 1.2 M-5.6 -.8V7.2H5.6V-.8" />
              </g>
            </g>
          </svg>
          <span className="map-bubble-label">Map</span>
        </span>
        <span className="glassnav-rim" aria-hidden="true" />
      </button>
    </div>
  );
}
