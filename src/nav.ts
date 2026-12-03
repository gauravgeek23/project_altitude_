export type TabId =
  | "note" | "guide" | "circuits" | "gems"
  // pages kept for old links and in-page links, not in the sidebar
  | "how" | "legend" | "credits" | "villages" | "passes" | "essentials" | "gear" | "emergency"
  | "swags" | "creator" | "terms";

/** The sidebar: four tabs, nothing else. */
export const NAV: { group: string; items: { id: TabId; label: string }[] }[] = [
  { group: "Project Altitude", items: [
    { id: "note", label: "Note" }, { id: "guide", label: "Guide" }, { id: "circuits", label: "Circuits" }, { id: "gems", label: "Hidden gems" },
  ] },
];
/** old addresses that still open a page; the hash names the section to scroll to */
export const ALIASES: Record<string, TabId> = { story: "creator", commute: "guide", stays: "guide", food: "guide", packing: "guide" };
export const FOOTER_NAV: { id: TabId; label: string }[] = [{ id: "creator", label: "Meet the creator" }];
/** small links at the foot of the Note */
export const FOOTER_PAIR: { id: TabId; label: string }[] = [{ id: "terms", label: "Terms" }, { id: "credits", label: "Credits" }];
const HIDDEN: { id: TabId; label: string }[] = [
  { id: "how", label: "Start here" }, { id: "legend", label: "Map legend" }, { id: "villages", label: "Villages" }, { id: "passes", label: "Passes" },
  { id: "essentials", label: "Guide" }, { id: "gear", label: "Guide" }, { id: "emergency", label: "Guide" }, { id: "swags", label: "Swags" },
];

export const ALL_TABS = [...NAV.flatMap((g) => g.items), ...FOOTER_NAV, ...FOOTER_PAIR, ...HIDDEN];
export const labelOf = (id: TabId) => ALL_TABS.find((t) => t.id === id)?.label ?? "";
export const isTab = (s: string): s is TabId => ALL_TABS.some((t) => t.id === s);

/** below this width the panel becomes a bottom sheet over a full-screen map */
export const PHONE = "(max-width: 699px)";
