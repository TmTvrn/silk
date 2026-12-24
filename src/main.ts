import "@fontsource/im-fell-english/latin-400-italic.css";
import "@fontsource/josefin-sans/latin-300.css";
import "@fontsource/josefin-sans/latin-400.css";
import "./ui/style.css";
import { Game } from "./app/game.ts";
import { Input } from "./app/input.ts";
import { Loop } from "./app/loop.ts";
import { Resolution } from "./app/resolution.ts";
import { stock } from "./audio/stock.ts";
import { createContext } from "./render/engine/gl.ts";
import { Scene } from "./render/scene.ts";
import { Save } from "./save/save.ts";
import { clamp } from "./shared/math.ts";
import { FLOORS } from "./sim/floors.ts";
import { el, node } from "./ui/dom.ts";

/**
 * Reads the address, builds the game and sets it going.
 *
 * ?floor=3 begins on that landing. ?seed=7 always gives the same climb. ?qa=1
 * stops the clock and hands stepping to a script (app/qa.ts); ?qa=live lets the
 * bot play in real time.
 */
async function start(): Promise<void> {
  const query = new URLSearchParams(location.search);
  const qa = query.get("qa");
  const jump = query.has("floor");

  const canvas = el<HTMLCanvasElement>("shaft");
  const scene = new Scene(createContext(canvas), paintQuality());
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const game = new Game(scene, new Input(canvas), {
    // Neither a script nor a jump to a floor by its address is anyone's climb.
    save: new Save(calm, qa !== null || jump),
    floor: clamp(Number(query.get("floor")) || 0, 0, FLOORS.length - 1),
    seed: Number(query.get("seed")) || (Date.now() & 0xffff)
  });
  const resolution = new Resolution(canvas, (w, h) => scene.resize(w, h));
  resolution.onStruggle = () => scene.drawHer();
  const loop = new Loop(game, resolution);

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    loop.stop();
    game.lose();
    // It usually comes back by itself, and at once. If not, somebody ought to say so.
    setTimeout(() => {
      el("sorry").replaceChildren(node("p", "", "Your browser stopped drawing the game."), reload());
      document.body.classList.add("broken");
    }, 1200);
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());

  if (qa) {
    const { attach } = await import("./app/qa.ts");
    const bot = attach(game);
    if (qa !== "live") return;
    loop.pilot = bot;
  } else {
    game.watchForLeaving();
    if (jump) game.skipTitle();
  }
  setTimeout(stock, 700);
  loop.start();
}

const reload = (): HTMLElement => {
  const b = node("button", "", "load it again");
  b.addEventListener("click", () => location.reload());
  return b;
};

/** The hotel is painted once, at a size to suit the screen it starts on. */
const paintQuality = (): number => clamp((Math.min(devicePixelRatio, 2) * Math.min(innerHeight, 1100)) / 900, 0.8, 1.35);

start().catch((err: unknown) => {
  console.error(err);
  document.body.classList.add("broken");
});
