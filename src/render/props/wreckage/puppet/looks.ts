/**
 * What each floor breaks across the shaft, and what hangs from it. There are
 * six beams so far; the other two floors have the nearest of them, with what is
 * theirs hung from it as it is drawn. When one of those has its own picture:
 * cut it with assets/puppets/make-wreckage.py, give it its bars in wreckage.js,
 * and name it here.
 */
import { lostProperty } from "../basement.ts";
import { quirk } from "../ironwork.ts";
import type { Span } from "../span.ts";
import { chains, warp } from "../upstairs.ts";
import type { Stock } from "./stock.ts";

export interface Look {
  beam: string;
  /** Real things that hang from it. */
  hang?: (stock: Stock, w: Span, z: number) => void;
  /** Those that are drawn, behind it. */
  drawn?: (w: Span) => void;
}

const LOOKS: readonly Look[] = [
  { beam: "lobby", hang: ropes },
  { beam: "linen", hang: wash },
  { beam: "kitchens", hang: pans },
  { beam: "ballroom", hang: lustres },
  { beam: "garden", hang: twigs },
  { beam: "kitchens", drawn: lostProperty },
  { beam: "nursery", hang: charms },
  { beam: "linen", drawn: warp },
  { beam: "lobby", drawn: chains }
];
export const lookOf = (floor: number): Look => LOOKS[floor] ?? (LOOKS[0] as Look);

/** The velvet rope they kept people back with. It hangs in a swag, and the swag swings. */
function ropes(stock: Stock, w: Span, z: number): void {
  const { at } = w;
  w.along(5.2, (u, i) => {
    if (i % 2) return;
    const a = w.hang(i);
    let pu = u - 1.15;
    let pv = -0.34;
    for (let k = 1; k <= 6; k++) {
      const x = (k / 6) * 2 - 1;
      const deep = (1 - x * x) * 0.62;
      const nu = u + x * 1.15 + Math.sin(a) * deep;
      const nv = -0.34 - Math.cos(a) * deep;
      stock.span("lobby.velvet", at.X(pu, pv), at.Y(pu, pv), at.X(nu, nv), at.Y(nu, nv), z + 0.3, 1);
      pu = nu;
      pv = nv;
    }
    for (const o of [-1.15, 1.15]) stock.put("lobby.ball", at.X(u + o, -0.34), at.Y(u + o, -0.34), z + 0.42, at.angle);
  });
}

/** Some of the wash, that swings from the top, the hem after; and the rings, slid along to wherever they were last pushed. */
function wash(stock: Stock, w: Span, z: number): void {
  const { at } = w;
  w.along(1.7, (u, i) => {
    if (quirk(w.id, i) < 0.36) return;
    const lean = Math.sin(w.hang(i, true)) + w.light.speed * 0.05 + Math.sin(w.clock * 1.6 + i) * 0.04 * w.sway;
    const long = (0.62 + quirk(w.id, i + 9) * 0.34) / 0.8;
    // Swung aside it is shorter, and wrung narrower.
    stock.put(quirk(w.id, i + 50) < 0.5 ? "linen.towel0" : "linen.towel1", at.X(u, -0.08), at.Y(u, -0.08), z - 0.1, at.angle + lean * 0.8, { sx: 0.95 - 0.12 * Math.abs(lean), sy: long });
  });
  w.along(1.15, (u, i) => {
    const x = u + w.light.at * 0.35 * (quirk(w.id, i + 30) - 0.2);
    stock.put("linen.ring", at.X(x, 0), at.Y(x, 0), z, at.angle + (quirk(w.id, i + 31) - 0.5) * 0.24);
  });
}

const HUNG = ["kitchens.hook", "kitchens.ladle", "kitchens.pan"];
/** What they hung on the rail. */
function pans(stock: Stock, w: Span, z: number): void {
  const { at } = w;
  w.along(1.45, (u, i) => {
    const what = HUNG[Math.floor(quirk(w.id, i + 3) * 4)];
    if (what) stock.put(what, at.X(u, -0.02), at.Y(u, -0.02), z - 0.05, at.angle + w.hang(i));
  });
}

/** The candles they never lit again, and what is left of the glass, swinging. */
function lustres(stock: Stock, w: Span, z: number): void {
  const { at } = w;
  w.along(0.62, (u, i) => {
    if (quirk(w.id, i + 12) < 0.22) return;
    const lean = w.hang(i, true) * 1.3;
    stock.put(quirk(w.id, i + 40) < 0.5 ? "ballroom.drop0" : "ballroom.drop1", at.X(u, -0.19), at.Y(u, -0.19), z + (i % 2 ? 0.28 : -0.1), at.angle + lean);
  });
  w.along(2, (u) => {
    stock.put("ballroom.cup", at.X(u, 0), at.Y(u, 0), z + 0.34, at.angle);
  });
}

/** What still grows on the bough. */
function twigs(stock: Stock, w: Span, z: number): void {
  const { at } = w;
  w.along(1.25, (u, i) => {
    if (quirk(w.id, i + 21) < 0.3) return;
    const flutter = Math.sin(w.clock * 3.1 + i) * 0.05 * w.sway;
    stock.put(quirk(w.id, i + 41) < 0.5 ? "garden.twig0" : "garden.twig1", at.X(u, -0.2), at.Y(u, -0.2), z + (i % 2 ? 0.24 : -0.2), at.angle + w.hang(i, true) + flutter, { sx: 1.25, sy: 1.25, turned: quirk(w.id, i + 71) < 0.4 });
  });
}

/** Stars and moons that somebody tied to the cot. */
function charms(stock: Stock, w: Span, z: number): void {
  const { at } = w;
  w.along(1.5, (u, i) => {
    stock.put(i % 2 ? "nursery.moon" : "nursery.star", at.X(u, -0.33), at.Y(u, -0.33), z + 0.3, at.angle + w.hang(i, true) * 1.2);
  });
}
