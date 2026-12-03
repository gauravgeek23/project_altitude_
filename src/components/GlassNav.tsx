import { useEffect, useId, useRef, useState } from "react";
import { NavIcon } from "./icons";

/**
 * A tab bar in Apple's Liquid Glass manner (iOS 26):
 * - the content behind shows through, lightly blurred and brightened, and bends at the rim (refraction);
 * - a bright specular edge that catches the light from one side (and follows the pointer on desktop);
 * - a liquid droplet marks the open tab: it slides, stretches on the way and settles, and lifts when pressed;
 * - the whole bar shrinks to icons when the page scrolls down, and comes back when it scrolls up.
 *
 * Refraction needs an SVG filter as a backdrop-filter, which only Chromium draws. Safari (every browser on
 * iPhone) and Firefox keep the rest of the look: blur, tint, rim and motion.
 */
export function GlassNav({ items, active, onPick, className, mini = false }: {
  items: { id: string; label: string }[]; active: number; onPick(id: string): void; className: string; mini?: boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  const fid = "lg" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null);

  // the displacement map: the pixels near the rim are pulled from further in, the way a thick glass edge bends light
  useEffect(() => {
    if (!canRefract || !nav.current) return;
    const el = nav.current;
    const draw = () => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (w < 20 || h < 20) return;
      setMap({ url: displacementMap(w, h, h / 2, Math.min(18, h * 0.3)), w, h });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // desktop: the specular edge turns toward the pointer, as the real one turns with the light
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = nav.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI + 90;
        el.style.setProperty("--light", `${a.toFixed(1)}deg`);
      });
    };
    addEventListener("pointermove", move);
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);

  const style: Record<string, string | number> = { "--n": items.length, "--i": Math.max(0, active) };
  if (map) style.backdropFilter = `url(#${fid})`;

  return (
    <nav ref={nav} className={"glassnav " + className + (mini ? " mini" : "") + (map ? " refract" : "")} aria-label="Sections" style={style}>
      {map && (
        <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
          <filter id={fid} x="0" y="0" width={map.w} height={map.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="soft" />
            <feImage href={map.url} x="0" y="0" width={map.w} height={map.h} result="map" preserveAspectRatio="none" />
            <feDisplacementMap in="soft" in2="map" scale="46" xChannelSelector="R" yChannelSelector="G" result="bent" />
            <feColorMatrix in="bent" type="saturate" values="1.7" />
          </filter>
        </svg>
      )}
      <span className="glassnav-rim" aria-hidden="true" />
      {active >= 0 && (
        <span className="glassnav-lens" aria-hidden="true">
          {/* keyed by the tab, so the stretch plays again on every move */}
          <i key={active} />
        </span>
      )}
      {items.map((t, i) => (
        <a key={t.id} href={`#${t.id}`} className={(i === active ? "on" : "") + (t.id === "map" ? " is-map" : "")} aria-current={i === active ? "page" : undefined}
          aria-label={t.label} onClick={(e) => { e.preventDefault(); onPick(t.id); }}>
          <NavIcon id={t.id} size={t.id === "map" ? 26 : 24} />
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}

/** Chromium (desktop and Android) draws SVG filters as backdrop-filters; WebKit and Firefox do not */
const canRefract = typeof navigator !== "undefined" && /Chrome\//.test(navigator.userAgent) && !/Firefox\//.test(navigator.userAgent);

/** R and G hold the x and y pull (128 = none) for a capsule w×h with corner radius r; the pull fades in over `band` px from the edge */
function displacementMap(w: number, h: number, r: number, band: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const hx = w / 2 - r, hy = h / 2 - r;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - hx, qy = Math.abs(py) - hy;
      // signed distance to the capsule's edge (negative inside) and the outward normal
      let nx: number, ny: number, d: number;
      if (qx > 0 || qy > 0) {
        const mx = Math.max(qx, 0), my = Math.max(qy, 0), len = Math.hypot(mx, my) || 1;
        d = len - r; nx = (mx / len) * Math.sign(px); ny = (my / len) * Math.sign(py);
      } else {
        d = Math.max(qx, qy) - r;
        if (qx > qy) { nx = Math.sign(px); ny = 0; } else { nx = 0; ny = Math.sign(py); }
      }
      const inside = -d;
      const s = inside >= band ? 0 : Math.pow(1 - Math.max(0, inside) / band, 2.2);
      const i = (y * w + x) * 4;
      img.data[i] = 128 - nx * s * 127;
      img.data[i + 1] = 128 - ny * s * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}
