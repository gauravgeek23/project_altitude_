import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { Coord, Region } from "./data/types";
import type { MapHandle } from "./MapCanvas";
import { mapLocations } from "./data/locations";
import { MAPKIT_TOKEN } from "./basemaps";

/* eslint-disable @typescript-eslint/no-explicit-any -- MapKit JS ships no types */
declare global { interface Window { mapkit?: any; __altitudeMapkitReady?: () => void } }

interface Props {
  region: Region;
  visible: Set<string>;
  activeCircuit: string | null;
  selectedLocation: string | null;
  kinds?: Set<string>;
  onSelectCircuit(id: string): void;
  onSelectLocation(id: string | null): void;
  onBackground?(): void;
  onScale?(kmPerPx: number): void;
  /** MapKit did not load or the token was refused: the panel falls back to the SVG map */
  onError(): void;
  /** px on the left covered by the floating panels */
  insetLeft?: number;
  /** phone: px at the bottom covered by the sheet */
  insetBottom?: number;
}

/** the widest view, as on the SVG map: the northern crown of India */
const CROWN: [Coord, Coord] = [[72.3, 32.0], [80.6, 37.2]];

const COLOR: Record<string, { color: string; glyph: string; glyphText?: string }> = {
  town: { color: "#ffd60a", glyph: "#3a2e00" },
  pass: { color: "#2c2c2e", glyph: "#ffffff", glyphText: "▲" },
  peak: { color: "#8e8e93", glyph: "#ffffff", glyphText: "▲" },
  lake: { color: "#32ade6", glyph: "#ffffff", glyphText: "≈" },
  poi: { color: "#ff9f0a", glyph: "#ffffff", glyphText: "★" },
  monastery: { color: "#8a1f3f", glyph: "#ffffff", glyphText: "☸" },
};

let loading: Promise<any> | null = null;
/** Loads MapKit JS once per page and authorises it with the build-time token. */
function loadMapKit(): Promise<any> {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    if (!MAPKIT_TOKEN) return reject(new Error("VITE_MAPKIT_TOKEN is not set"));
    const ready = () => {
      const mk = window.mapkit;
      let settled = false;
      mk.addEventListener("configuration-change", (e: any) => { if (!settled && (e.status === "Initialized" || e.status === "Refreshed")) { settled = true; resolve(mk); } });
      mk.addEventListener("error", (e: any) => { if (!settled) { settled = true; reject(new Error(`MapKit: ${e.status}`)); } });
      mk.init({ authorizationCallback: (done: (t: string) => void) => done(MAPKIT_TOKEN!), language: "en" });
      // a token that is never answered: give up after a while rather than show a blank panel
      setTimeout(() => { if (!settled) { settled = true; reject(new Error("MapKit: timed out")); } }, 12000);
    };
    window.__altitudeMapkitReady = ready;
    const s = document.createElement("script");
    s.src = "https://cdn.apple-mapkit.com/mk/5.x.x/mapkit.core.js";
    s.crossOrigin = "anonymous";
    s.async = true;
    s.dataset.callback = "__altitudeMapkitReady";
    s.dataset.libraries = "map,annotations,overlays";
    s.onerror = () => reject(new Error("MapKit JS could not be downloaded"));
    document.head.appendChild(s);
  });
  loading.catch(() => { loading = null; });
  return loading;
}

const regionOf = (mk: any, [[w, s], [e, n]]: [Coord, Coord], pad = 1.25) =>
  new mk.CoordinateRegion(new mk.Coordinate((s + n) / 2, (w + e) / 2), new mk.CoordinateSpan(Math.max(0.05, (n - s) * pad), Math.max(0.05, (e - w) * pad)));

/** The route map drawn by Apple MapKit JS: hybrid satellite, the circuits as lines, the places as markers. */
export const AppleMap = forwardRef<MapHandle, Props>(function AppleMap(props, ref) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const mkRef = useRef<any>(null);
  const lines = useRef<Map<string, any>>(new Map());
  const markers = useRef<Map<string, any>>(new Map());
  const cb = useRef(props);
  cb.current = props;

  // create the map once
  useEffect(() => {
    let dead = false;
    loadMapKit().then((mk) => {
      if (dead || !el.current) return;
      mkRef.current = mk;
      const map = new mk.Map(el.current, {
        mapType: mk.Map.MapTypes.Hybrid,
        showsCompass: mk.FeatureVisibility.Adaptive,
        showsZoomControl: false, showsMapTypeControl: false, showsUserLocationControl: false,
        showsScale: mk.FeatureVisibility.Hidden,
        // leave room for the search and circuit bar on top and the zoom stack on the right
        padding: new mk.Padding(110, 60, 40 + (cb.current.insetBottom ?? 0), 20 + (cb.current.insetLeft ?? 0)),
        region: regionOf(mk, CROWN, 1),
      });
      mapRef.current = map;

      const { data } = cb.current.region;
      for (const c of data.circuits) {
        const coords = c.legs.flatMap((l) => l.segments.flatMap((s) => s.coords ?? [])).map(([lon, lat]) => new mk.Coordinate(lat, lon));
        if (!coords.length) continue;
        const line = new mk.PolylineOverlay(coords, { style: new mk.Style({ strokeColor: c.color, lineWidth: 4, lineJoin: "round", lineCap: "round" }) });
        line.data = { circuit: c.id };
        lines.current.set(c.id, line);
      }
      map.addOverlays([...lines.current.values()]);

      for (const l of mapLocations(data)) {
        const look = COLOR[l.kind] ?? COLOR.poi;
        const m = new mk.MarkerAnnotation(new mk.Coordinate(l.lat!, l.lon!), {
          title: l.name, subtitle: l.elev != null ? `${l.elev.toLocaleString("en-IN")} m` : undefined,
          color: l.accent ? "#e3241b" : look.color, glyphColor: look.glyph, glyphText: look.glyphText,
          displayPriority: l.hub || l.accent ? 1000 : (l.tier ?? 1) === 1 ? 750 : (l.tier === 2 ? 500 : 250),
          data: { id: l.id, kind: l.kind },
        });
        markers.current.set(l.id, m);
      }

      map.addEventListener("select", (e: any) => {
        if (e.annotation?.data?.id) cb.current.onSelectLocation(e.annotation.data.id);
        else if (e.overlay?.data?.circuit) cb.current.onSelectCircuit(e.overlay.data.circuit);
      });
      map.addEventListener("deselect", (e: any) => {
        if (e.annotation && !map.selectedAnnotation) cb.current.onSelectLocation(null);
        else if (e.overlay) cb.current.onBackground?.();
      });
      const scale = () => {
        const r = map.region, w = el.current?.clientWidth || 1;
        cb.current.onScale?.((r.span.longitudeDelta * 111.32 * Math.cos((r.center.latitude * Math.PI) / 180)) / w);
      };
      map.addEventListener("region-change-end", scale);
      scale();
      sync();
    }).catch((err) => { console.warn(err); if (!dead) cb.current.onError(); });
    return () => {
      dead = true;
      mapRef.current?.destroy();
      mapRef.current = null; lines.current.clear(); markers.current.clear();
    };
  }, []);

  // circuits: picked one on its own, the highlighted one stronger
  const sync = () => {
    const map = mapRef.current, mk = mkRef.current;
    if (!map || !mk) return;
    const { visible, activeCircuit, kinds, selectedLocation, region } = cb.current;
    for (const c of region.data.circuits) {
      const line = lines.current.get(c.id);
      if (!line) continue;
      line.visible = visible.has(c.id);
      line.style = new mk.Style({
        strokeColor: c.color, lineJoin: "round", lineCap: "round",
        lineWidth: activeCircuit === c.id ? 6 : 4, strokeOpacity: activeCircuit && activeCircuit !== c.id ? 0.35 : 1,
      });
    }
    const want = [...markers.current.entries()].filter(([id, m]) => !kinds || kinds.has(m.data.kind) || id === selectedLocation).map(([, m]) => m);
    const have = new Set<any>(map.annotations);
    const wantSet = new Set(want);
    const drop = map.annotations.filter((a: any) => !wantSet.has(a));
    if (drop.length) map.removeAnnotations(drop);
    const add = want.filter((m) => !have.has(m));
    if (add.length) map.addAnnotations(add);
    const sel = selectedLocation ? markers.current.get(selectedLocation) : null;
    if (sel && map.selectedAnnotation !== sel) sel.selected = true;
    if (!sel && map.selectedAnnotation) map.selectedAnnotation.selected = false;
  };
  useEffect(() => { const mk = mkRef.current; if (mapRef.current && mk) mapRef.current.padding = new mk.Padding(110, 60, 40 + (props.insetBottom ?? 0), 20 + (props.insetLeft ?? 0)); }, [props.insetLeft, props.insetBottom]);
  useEffect(sync, [props.visible, props.activeCircuit, props.kinds, props.selectedLocation]);

  useImperativeHandle(ref, () => {
    const zoom = (f: number) => {
      const map = mapRef.current, mk = mkRef.current;
      if (!map) return;
      const r = map.region;
      map.setRegionAnimated(new mk.CoordinateRegion(r.center, new mk.CoordinateSpan(Math.min(60, r.span.latitudeDelta * f), Math.min(120, r.span.longitudeDelta * f))), true);
    };
    return {
      zoomIn: () => zoom(1 / 1.6),
      zoomOut: () => zoom(1.6),
      reset: () => { if (mapRef.current) mapRef.current.setRegionAnimated(regionOf(mkRef.current, CROWN, 1), true); },
      fitTo: (b) => { if (mapRef.current) mapRef.current.setRegionAnimated(regionOf(mkRef.current, b), true); },
    };
  }, []);

  return <div className="map-canvas apple-map" ref={el} />;
});
