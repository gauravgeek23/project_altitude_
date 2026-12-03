import { useEffect, useState, type ReactNode } from "react";
import * as G from "../content/guide";
import { BY_ID, CIRCUIT_META, CIRCUIT_ORDER, PASSES } from "../content/places";
import { hasPhotos } from "../content/images";
import { REGIONS, DEFAULT_REGION } from "../map/data/regions";
import { PlacePhoto } from "./PlacePhoto";
import type { CircuitId } from "../content/types";
import type { TabProps } from "./Tabs";
import "../styles/ios.css";

/* The four tabs, in the manner of an iOS app: large titles, inset grouped lists, few words.
   Every fact comes from content/guide.ts; the words here are only shorter. */

const region = REGIONS[DEFAULT_REGION].data;
const terrain = Object.fromEntries(region.locations.filter((l) => l.elev != null).map((l) => [l.id, l.elev as number]));
const circuitKm = Object.fromEntries(region.circuits.map((c) => [c.id, c.km]));
const fmt = (n: number) => n.toLocaleString("en-IN");

/* ------------------------------------------------------------------ symbols: one family, 24 grid, 1.75 stroke */
const SYM: Record<string, string> = {
  bike: "M5.5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18.5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M5.5 15l3.5-6h5.5l4 6 M7 9h4 M14.5 9 16 6h2.5",
  train: "M7 3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z M4 10h16 M8.5 13.5h.01 M15.5 13.5h.01 M8 17l-2 4 M16 17l2 4",
  key: "M8 14a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z M11.2 12.7 20 21.5 M15.5 17.2l2.3-2.3 M18 19.7l2.3-2.3",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  ticket: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z M14.5 7v10",
  doc: "M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6",
  fuel: "M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16 M3.5 21h13 M8 8h4 M15 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3",
  signal: "M5 20v-3 M10 20v-7 M15 20V9 M20 20V4",
  wallet: "M4 7.5A2.5 2.5 0 0 1 6.5 5H18v4 M4 7.5V18a2 2 0 0 0 2 2h14V9H6.5A2.5 2.5 0 0 1 4 7.5z M16.5 14.5h.01",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3.2 2",
  bed: "M3 19V6 M3 15h18v4 M21 15v-2.5A3.5 3.5 0 0 0 17.5 9H11v6 M7 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  tent: "M3 20 12 4l9 16z M9 20l3-6 3 6",
  phone: "M5 4h3.5l2 5-2.5 1.5a11 11 0 0 0 5.5 5.5l1.5-2.5 5 2V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
  heart: "M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 8 3.5C20 15.4 12 20 12 20z M8 12h2l1.2-2.2L13 14l1.2-2H16",
  cloud: "M7 17h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 8.5 4.3 4.3 0 0 0 7 17z M9 20.5l1-1.7 M13 20.5l1-1.7",
  wrench: "M15 4a5 5 0 0 0-4.6 6.9L4 17.3V20h2.7l6.4-6.4A5 5 0 0 0 20 9l-3 3-3-1-1-3z",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  route: "M6 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M8.5 17H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.5 21a7.5 7.5 0 0 1 15 0",
  bowl: "M3 11h18a9 9 0 0 1-18 0z M8 7.5c0-1.4 1-1.9 1-3.3 M12 7.5c0-1.4 1-1.9 1-3.3 M16 7.5c0-1.4 1-1.9 1-3.3",
  shield: "M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6z M9 12l2 2 4-4",
  bag: "M6 8h12l1 12H5z M9 8V6a3 3 0 0 1 6 0v2",
  mountain: "M2 20 9 8l4 6 3-4 6 10z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  chevron: "M9 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
};
export function Sym({ n, size = 18, className }: { n: string; size?: number; className?: string }) {
  return (
    <svg className={"sym" + (className ? " " + className : "")} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SYM[n]} /></svg>
  );
}
/** the system colours an iOS settings tile uses */
const TINT = { blue: "#0a84ff", green: "#30d158", orange: "#ff9f0a", red: "#ff453a", purple: "#bf5af2", teal: "#40c8e0", indigo: "#5e5ce6", grey: "#8e8e93", pink: "#ff375f", yellow: "#ffd60a" };
type Tint = keyof typeof TINT;
const Tile = ({ n, tint, color }: { n: string; tint?: Tint; color?: string }) => (
  <span className="ios-tile" style={{ ["--t" as string]: color ?? TINT[tint ?? "blue"] }}><Sym n={n} size={17} /></span>
);

/* ------------------------------------------------------------------ building blocks */
function Large({ title, sub }: { title: string; sub?: string }) {
  return <header className="ios-large"><h1>{title}</h1>{sub && <p>{sub}</p>}</header>;
}
function Group({ title, foot, children, plain }: { title?: string; foot?: ReactNode; children: ReactNode; plain?: boolean }) {
  return (
    <section className="ios-section">
      {title && <h2 className="ios-h">{title}</h2>}
      <div className={plain ? "ios-plain" : "ios-group"}>{children}</div>
      {foot && <p className="ios-foot">{foot}</p>}
    </section>
  );
}
function Row({ icon, tint, color, title, sub, detail, href, onClick, chevron, num }: {
  icon?: string; tint?: Tint; color?: string; title: ReactNode; sub?: ReactNode; detail?: ReactNode; href?: string; onClick?(): void; chevron?: boolean; num?: number;
}) {
  const inner = (
    <>
      {num != null ? <span className="ios-num">{num}</span> : icon && <Tile n={icon} tint={tint} color={color} />}
      <span className="ios-row-text"><span className="ios-row-title">{title}</span>{sub && <span className="ios-row-sub">{sub}</span>}</span>
      {detail && <span className="ios-row-detail">{detail}</span>}
      {(chevron || href) && <Sym n="chevron" size={15} className="ios-chev" />}
    </>
  );
  if (href) return <a className="ios-row tap" href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{inner}</a>;
  if (onClick) return <button type="button" className="ios-row tap" onClick={onClick}>{inner}</button>;
  return <div className="ios-row">{inner}</div>;
}
function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const i = options.findIndex((o) => o.id === value);
  return (
    <div className="ios-seg" role="tablist" aria-label={label} style={{ ["--n" as string]: options.length, ["--i" as string]: i }}>
      <span className="ios-seg-thumb" aria-hidden="true" />
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}
const Stats = ({ items }: { items: { v: string; k: string }[] }) => (
  <div className="ios-stats">{items.map((s) => <div key={s.k} className="ios-stat"><b>{s.v}</b><span>{s.k}</span></div>)}</div>
);
const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};

/* ------------------------------------------------------------------ Note */
const CHAPTERS: { title: string; line: string; photo: [string, number]; circuit?: CircuitId }[] = [
  { title: "Leaving", line: "A serviced bike in Delhi, a start line at India Gate, six days of rain on Hamta Pass.", photo: ["story", 0] },
  { title: "Zanskar", line: "Learning the scale. Shinku La, Phuktal in its cliff, Lamayuru's moonland.", photo: ["story", 1], circuit: "zanskar" },
  { title: "Nubra", line: "First snow on Khardung La, then four days in Turtuk, a village you can only walk into.", photo: ["turtuk", 0], circuit: "nubra" },
  { title: "Changthang", line: "The one I came for. 75 km without a road, then the summit of Umling La.", photo: ["story", 2], circuit: "changthang" },
  { title: "Spiti", line: "Four days under Kinnaur Kailash, a letter from Hikkim, and the long road home.", photo: ["kalpa", 0], circuit: "spiti" },
];
export function NotePage({ onTab, onCircuit }: TabProps) {
  return (
    <div className="ios">
      <div className="ios-hero">
        <PlacePhoto id="creator" index={1} alt="At the top of Umling La" caption={false} className="place-photo ios-hero-photo" />
        <div className="ios-hero-text" aria-hidden="true">
          <span>A rider's field guide</span>
          <strong>Project Altitude</strong>
          <span>Ladakh · Himachal</span>
        </div>
      </div>

      <Stats items={[{ v: "5,200", k: "kilometres" }, { v: "20+", k: "high passes" }, { v: "4", k: "circuits" }, { v: "45", k: "days" }]} />

      <p className="ios-lead">One obsession: <b>altitude</b>. Every pass a little higher than the last, all the way to <b>Umling&nbsp;La, 5,800&nbsp;m</b>.</p>

      <section className="ios-section">
        <h2 className="ios-h">The ride</h2>
        <div className="ios-chapters">
          {CHAPTERS.map((c, k) => (
            <button key={c.title} type="button" className="ios-chapter" disabled={!c.circuit}
              style={{ ["--c" as string]: c.circuit ? CIRCUIT_META[c.circuit].color : "#8e8e93" }}
              onClick={() => { if (c.circuit) { onCircuit(c.circuit); onTab("circuits"); } }}>
              <PlacePhoto id={c.photo[0]} index={c.photo[1]} alt={c.title} caption={false} interactive={false} className="place-photo ios-chapter-photo" />
              <span className="ios-chapter-text">
                <small>{String(k).padStart(2, "0")}</small>
                <b>{c.title}</b>
                <span>{c.line}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="ios-section">
        <div className="ios-letter">
          <p className="ios-letter-hi">{G.NOTE.salute}</p>
          <p>Everything I wished I'd had before I left: the four circuits as I rode them, where I slept and ate, and the small places that made the trip.</p>
          <p>Nothing here is live. Roads close and seasons turn, so check every pass before you set out, and ask the people who live along these roads.</p>
          <p className="ios-letter-off">{G.NOTE.signoff}</p>
          <p className="ios-sign">{G.NOTE.signature}</p>
        </div>
      </section>

      <Group>
        <Row icon="route" tint="blue" title="Choose a circuit" sub="Four rides, day by day" onClick={() => onTab("circuits")} chevron />
        <Row icon="compass" tint="orange" title="Read the guide" sub="Getting there, gear, stays, safety" onClick={() => onTab("guide")} chevron />
        <Row icon="person" tint="grey" title="Meet the creator" sub="Gaurav Kumar" onClick={() => onTab("creator")} chevron />
      </Group>

      <p className="ios-small-links">
        <button type="button" onClick={() => onTab("terms")}>Terms</button><span aria-hidden="true">·</span>
        <button type="button" onClick={() => onTab("credits")}>Credits</button><span aria-hidden="true">·</span>
        <button type="button" onClick={() => onTab("legend")}>Map legend</button>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ Guide */
type GuideTab = "go" | "gear" | "stay" | "safety";
const guideFromHash = (): GuideTab => {
  const h = location.hash.slice(1);
  if (h === "emergency") return "safety";
  if (h === "gear" || h === "packing") return "gear";
  if (h === "stays" || h === "food") return "stay";
  return "go";
};
export function GuidePage(_: TabProps) {
  const [tab, setTab] = useState<GuideTab>(guideFromHash);
  return (
    <div className="ios">
      <Large title="Guide" sub="Everything to sort out before the first pass." />
      <Seg label="Guide sections" value={tab} onChange={setTab}
        options={[{ id: "go", label: "Get there" }, { id: "gear", label: "Gear" }, { id: "stay", label: "Stay & eat" }, { id: "safety", label: "Safety" }]} />
      <div className="ios-pane" key={tab}>
        {tab === "go" && <GetThere />}
        {tab === "gear" && <Gear />}
        {tab === "stay" && <StayEat />}
        {tab === "safety" && <Safety />}
      </div>
    </div>
  );
}

function GetThere() {
  return (
    <>
      <Group title="Three ways to the start" foot={G.COMMUTE.rule}>
        <Row icon="bike" tint="blue" title="Ride from home" sub="One continuous journey. Budget extra days, fuel and a service before the first pass." />
        <Row icon="train" tint="green" title="Ship your bike" sub="By train or truck. Confirm the packing, insurance and the date you collect it." />
        <Row icon="key" tint="orange" title="Rent in Leh or Manali" sub="Check the bike, the deposit and the insurance, and that the agreement allows your route." />
      </Group>

      <Group title="Shipping by train" foot="The general process. Rules, packing and charges vary by station, so confirm at the parcel office first.">
        <Row num={1} title="Book at the parcel office" sub="At your departure station, a day or two before you want it sent." />
        <Row num={2} title="Carry the papers" sub="RC, licence and ID, with photocopies." />
        <Row num={3} title="Run the tank dry" sub="A bike with fuel in it won't be accepted." />
        <Row num={4} title="Have it packed" sub="Packers work at most big stations. Photograph the bike first." />
        <Row num={5} title="Collect with the receipt" sub="At the parcel office at the other end." />
      </Group>

      <Group title="Where to start">
        <Row icon="pin" tint="red" title="Leh" sub="Nubra and Changthang. Acclimatise, permits, supplies." />
        <Row icon="pin" tint="red" title="Manali" sub="Zanskar over Shinku La, and the way home from Changthang." />
        <Row icon="pin" tint="red" title="Kargil" sub="Zanskar from the west." />
        <Row icon="pin" tint="red" title="Chandigarh · Shimla" sub="Spiti, up through Kinnaur." />
      </Group>

      <Group title="Know before you go" foot="The new roads (Demchok–Nyoma, the Zanskar highway) were on Mappls before Google Maps.">
        <Row icon="ticket" tint="purple" title="Permit" sub="About ₹400 online from Leh tourism. Covers Nubra, Pangong, Hanle, Umling La and the border villages." />
        <Row icon="doc" tint="grey" title="Papers" sub="Licence, RC, pollution certificate, Aadhaar." />
        <Row icon="fuel" tint="green" title="Fuel" sub="270–300 km a tank. Fill up before Hanle." />
        <Row icon="signal" tint="blue" title="Network" sub="Airtel worked everywhere. Buy a SIM in Leh." />
        <Row icon="wallet" tint="teal" title="Money" sub="UPI almost everywhere. The whole ride came to about ₹1 lakh." />
        <Row icon="clock" tint="orange" title="Rhythm" sub="Ride 7 am to 2 pm. Cross streams early; it's dark by five." />
      </Group>
    </>
  );
}

const PACK_KEY = "altitude-pack-v2";
const PACK_ICON: Record<string, [string, Tint]> = {
  gear: ["shield", "blue"], bike: ["wrench", "grey"], nav: ["compass", "orange"], med: ["heart", "red"], clothes: ["bag", "indigo"], docs: ["doc", "teal"], pass: ["mountain", "green"],
};
function Gear() {
  const [done, setDone] = useState<string[]>(() => store.get(PACK_KEY, []));
  useEffect(() => store.set(PACK_KEY, done), [done]);
  const toggle = (k: string) => setDone((d) => (d.includes(k) ? d.filter((x) => x !== k) : [...d, k]));
  const total = G.PACKING.reduce((n, g) => n + g.items.length, 0);
  const rows = G.BIKE.rows.filter((r) => !["Electronics"].includes(r.k));
  return (
    <>
      <section className="ios-section">
        <h2 className="ios-h">The bike I rode</h2>
        <div className="ios-bike">
          <Tile n="bike" tint="indigo" />
          <div><b>{G.BIKE.model}</b><span>270–300 km a tank · off-road tyres</span></div>
        </div>
        <div className="ios-group">
          {rows.map((r) => <div key={r.k} className="ios-kv"><span>{r.k}</span><p>{r.v}</p></div>)}
        </div>
      </section>

      <section className="ios-section">
        <div className="ios-h-row"><h2 className="ios-h">Packing list</h2><span className="ios-progress">{done.length} of {total}</span></div>
        <div className="ios-bar"><span style={{ width: `${(done.length / total) * 100}%` }} /></div>
        <div className="ios-group">
          {G.PACKING.map((g) => {
            const n = g.items.filter((i) => done.includes(`${g.id}:${i}`)).length;
            const [icon, tint] = PACK_ICON[g.id] ?? ["bag", "grey"];
            return (
              <details key={g.id} className="ios-disclosure">
                <summary className="ios-row tap">
                  <Tile n={icon} tint={tint} />
                  <span className="ios-row-text"><span className="ios-row-title">{g.title}</span></span>
                  <span className="ios-row-detail">{n}/{g.items.length}</span>
                  <Sym n="chevron" size={15} className="ios-chev" />
                </summary>
                <ul className="ios-checks">
                  {g.items.map((i) => {
                    const k = `${g.id}:${i}`, on = done.includes(k);
                    return <li key={k}><button type="button" className={on ? "on" : ""} aria-pressed={on} onClick={() => toggle(k)}><span className="ios-check"><Sym n="check" size={13} /></span>{i}</button></li>;
                  })}
                </ul>
              </details>
            );
          })}
        </div>
        <p className="ios-foot">{G.PACKING_INTRO.rule} Ticks are saved on this device.</p>
      </section>
    </>
  );
}

function StayEat() {
  return (
    <>
      <section className="ios-section">
        <div className="ios-feature">
          <Tile n="bed" tint="indigo" />
          <b>₹1,500–2,500</b>
          <span>a night for a room, dinner and breakfast, almost everywhere. August was the cheapest.</span>
        </div>
      </section>

      <Group title="How I found beds">
        <Row icon="pin" tint="blue" title="Search Google Maps at the next stop" sub="Homestays are listed as hotels too." />
        <Row icon="tent" tint="red" title="Leave the tent" sub="Only Pangong earns its weight. A homestay is warmer and cheaper than you think." />
        <Row icon="shield" tint="green" title="Confirm before remote days" sub={G.STAYS.rule} />
      </Group>

      <Group title="Beds I'd go back to">
        {G.STAYS.best.map((b) => {
          const [place, ...rest] = b.split(", ");
          return <Row key={b} icon="bed" tint="indigo" title={place} sub={rest.join(", ")} />;
        })}
      </Group>

      <Group title="Where the beds are">
        {G.STAYS.hubs.map((h) => <Row key={h.circuit} icon="route" color={CIRCUIT_META[h.circuit].color} title={CIRCUIT_META[h.circuit].name} sub={h.places} />)}
      </Group>

      <section className="ios-section">
        <h2 className="ios-h">Eat light, eat late</h2>
        <p className="ios-text">Tea and a banana or an omelette to start, the big meal at two when the riding's done, a light dinner. Carry snacks: the next kitchen may be shut.</p>
        <div className="ios-dishes">
          {G.DISHES.map((d) => (
            <div key={d.id} className="ios-dish">
              {hasPhotos(d.id)
                ? <PlacePhoto id={d.id} alt={d.name} caption={false} className="place-photo ios-dish-photo" />
                : <span className="ios-dish-art"><Sym n="bowl" size={26} /></span>}
              <b>{d.name}</b>
              <span>{d.where}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function Safety() {
  const E = G.EMERGENCY;
  const numbers = G.CONTACTS.filter((c) => c.tel && c.tel !== "112");
  return (
    <>
      <section className="ios-section">
        <a className="ios-sos" href="tel:112">
          <span className="ios-sos-icon"><Sym n="phone" size={22} /></span>
          <span><b>Call 112</b><small>Police, fire and ambulance, anywhere in India</small></span>
        </a>
      </section>

      <Group title="Numbers to save" foot="From official pages, not yet re-checked. Confirm them before you leave.">
        {numbers.map((c) => <Row key={c.service} icon="phone" tint="green" title={c.service} sub={c.contact} href={`tel:${c.tel}`} />)}
      </Group>

      <section className="ios-section">
        <h2 className="ios-h">Altitude sickness</h2>
        <div className="ios-card">
          <p className="ios-card-label">Watch for</p>
          <div className="ios-pills">{E.altitudeSigns.map((s) => <span key={s} className="ios-pill">{s}</span>)}</div>
          <p className="ios-card-label">If it starts</p>
          <ol className="ios-steps">
            <li>Stop climbing.</li>
            <li>Don't push on to the next pass.</li>
            <li>Get medical advice.</li>
            <li>If it's severe or getting worse, go down now, and never leave a sick rider alone.</li>
          </ol>
        </div>
        <p className="ios-foot">Give Leh at least 48 hours before going higher. Carry an oxygen can for the Umling La day. Hospitals in Leh and Manali.</p>
      </section>

      <Group title="If the bike breaks down">
        <Row num={1} title="Get off the road and be seen" />
        <Row num={2} title="Send your location to someone" />
        <Row num={3} title="Call a mechanic or recovery" />
        <Row num={4} title="Skip risky roadside repairs" />
      </Group>

      <Group title="If the weather turns" foot={E.rule}>
        <Row icon="cloud" tint="teal" title="Don't force a stream crossing" />
        <Row icon="clock" tint="orange" title="Don't ride into the dark to catch up" />
        <Row icon="shield" tint="blue" title="Follow police and local instructions" />
      </Group>

      <Group title="Road status">
        {E.roadStatus.map((r) => <Row key={r.link} icon="link" tint="grey" title={r.name.replace(/ \(.*\)$/, "")} sub={r.name.match(/\((.*)\)/)?.[1]} href={r.link} />)}
      </Group>

      <p className="ios-foot ios-disclaimer">{E.disclaimer}</p>
    </>
  );
}

/* ------------------------------------------------------------------ Circuits */
export function CircuitsPage({ onPlace, onCircuit }: TabProps) {
  const [open, setOpen] = useState<CircuitId | null>(null);
  useEffect(() => () => onCircuit(null), []);
  const pick = (id: CircuitId) => { const n = open === id ? null : id; setOpen(n); onCircuit(n); };
  const total = CIRCUIT_ORDER.reduce((s, c) => s + (circuitKm[c] ?? 0), 0);
  return (
    <div className="ios">
      <Large title="Circuits" sub="Four rides, each its own journey. Tap one to see it on the map." />
      <div className="ios-circuits">
        {G.CIRCUITS.map((c, k) => {
          const m = CIRCUIT_META[c.id], on = open === c.id;
          const passes = PASSES.filter((p) => p.circuits.includes(c.id)).length;
          const high = c.stops.map((id) => BY_ID[id]).filter((p) => p?.mapId && terrain[p.mapId!]).sort((x, y) => terrain[y.mapId!] - terrain[x.mapId!])[0];
          const photo = c.stops.find((id) => hasPhotos(id) && BY_ID[id]?.circuits[0] === c.id) ?? c.stops.find((id) => hasPhotos(id));
          return (
            <article key={c.id} className={"ios-circuit" + (on ? " on" : "")} style={{ ["--c" as string]: m.color }}>
              <button type="button" className="ios-circuit-head" aria-expanded={on} onClick={() => pick(c.id)}>
                {photo && <PlacePhoto id={photo} alt={m.name} caption={false} interactive={false} className="place-photo ios-circuit-photo" />}
                <span className="ios-circuit-title"><small>Circuit {String(k + 1).padStart(2, "0")}</small><b>{m.name}</b></span>
              </button>
              <div className="ios-circuit-body">
                <div className="ios-mini-stats">
                  <span><b>{fmt(circuitKm[c.id])}</b> km</span>
                  <span><b>{c.window.replace(", as ridden", "")}</b></span>
                  <span><b>{passes}</b> passes</span>
                  {high && <span>top <b>{fmt(terrain[high.mapId!])}</b> m</span>}
                </div>
                <p className="ios-text">{m.character}</p>
                <button type="button" className="ios-link-btn" onClick={() => pick(c.id)} aria-expanded={on}>
                  {on ? "Hide the days" : "Day by day"}<Sym n="down" size={14} className={on ? "flip" : ""} />
                </button>
                {on && (
                  <div className="ios-days">
                    <ol className="ios-timeline">
                      {c.days.map((d) => <li key={d.day}><span className="ios-day">{d.day === "+1" ? "+1" : `Day ${d.day}`}</span><b>{d.plan}</b><span>{d.objective}</span></li>)}
                    </ol>
                    <p className="ios-card-label">Highlights</p>
                    <div className="ios-pills">{c.highlights.map((h) => <span key={h} className="ios-pill">{h}</span>)}</div>
                    <p className="ios-caution"><Sym n="cloud" size={15} />{c.caution}</p>
                    <div className="ios-pills">
                      {c.stops.filter((id) => BY_ID[id]?.mapId).map((id) => <button key={id} type="button" className="ios-pill tap" onClick={() => onPlace(BY_ID[id].mapId!)}>{BY_ID[id].name}</button>)}
                    </div>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <section className="ios-section">
        <div className="ios-feature">
          <Tile n="mountain" tint="red" />
          <b>All four · ≈ {fmt(total)} km</b>
          <span>Ride them one at a time, or link them into the full expedition. Seasonal passes decide how they connect.</span>
        </div>
      </section>
    </div>
  );
}
