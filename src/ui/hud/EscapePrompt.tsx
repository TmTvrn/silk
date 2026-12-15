import React, { useLayoutEffect, useRef } from "react";
import { motion } from "framer-motion";
import { usePlayerStore, type EscapeDirection } from "./hudStore";

/**
 * Web-trap cue. A compact plate pinned beside the trapped larva (HudSyncSystem projects the
 * larva through the live camera into play-region fractions), on the larva's wall side so it
 * never sits over the open shaft. Mirrors PlayerStateUtils.updateWebStruggle: a struggle input
 * only counts when its direction differs from the last counted one, so the cue shows the two
 * keys of the current axis with the next press lit and the spent one dimmed.
 */
type Dir = Exclude<EscapeDirection, "">;

const OPPOSITE: Record<Dir, Dir> = {
  LEFT: "RIGHT",
  RIGHT: "LEFT",
  UP: "DOWN",
  DOWN: "UP"
};

function nextEscapeDirection(last: EscapeDirection): Dir {
  return last === "" ? "LEFT" : OPPOSITE[last];
}

const GLYPHS: Record<Dir, { arrow: string; wasd: string }> = {
  UP: { arrow: "▲", wasd: "W" },
  LEFT: { arrow: "◀", wasd: "A" },
  DOWN: { arrow: "▼", wasd: "S" },
  RIGHT: { arrow: "▶", wasd: "D" }
};

/** Gap between the larva's drawn body and the cue, and the cue's inset from the play edges (px). */
const GAP_PX = 10;
const EDGE_PX = 6;

interface EscapePromptProps {
  isBreaking: boolean;
  progress: number;
  required: number;
  lastDirection: EscapeDirection;
  flashDirection: string;
  useWasd: boolean;
}

/**
 * Place the cue from the larva's play-region fraction. Beside the larva toward its nearest wall
 * when there is room; otherwise (larva clinging to the wall) just below it, or above it in the
 * lower part of the shaft, hugging that wall. Always clamped inside the play region.
 */
function placeCue(el: HTMLElement, ax: number, ay: number): void {
  const field = el.parentElement;
  if (!field) return;
  const fw = field.clientWidth;
  const fh = field.clientHeight;
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (fw <= 0 || fh <= 0 || w <= 0 || h <= 0) return;

  const lx = ax * fw;
  const ly = ay * fh;
  // Drawn larva half-extents (it scales with the play region's height).
  const halfW = Math.max(10, fh * 0.022);
  const halfH = Math.max(18, fh * 0.04);
  const towardRight = ax >= 0.5;
  const room = towardRight ? fw - lx - halfW : lx - halfW;

  let left: number;
  let top: number;
  let mode: "beside" | "below" | "above";
  if (room >= w + GAP_PX + EDGE_PX) {
    mode = "beside";
    left = towardRight ? lx + halfW + GAP_PX : lx - halfW - GAP_PX - w;
    top = ly - h / 2;
  } else {
    mode = ay < 0.62 ? "below" : "above";
    left = lx - w / 2;
    top = mode === "below" ? ly + halfH + GAP_PX : ly - halfH - GAP_PX - h;
  }
  left = Math.max(EDGE_PX, Math.min(fw - EDGE_PX - w, left));
  top = Math.max(EDGE_PX, Math.min(fh - EDGE_PX - h, top));

  // The caret points from the cue at the larva.
  const caretX = Math.max(14, Math.min(w - 14, lx - left));
  const caretY = Math.max(14, Math.min(h - 14, ly - top));
  el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  el.style.setProperty("--caret-x", `${Math.round(caretX)}px`);
  el.style.setProperty("--caret-y", `${Math.round(caretY)}px`);
  el.dataset.mode = mode === "beside" ? (towardRight ? "right" : "left") : mode;
}

export const EscapePrompt: React.FC<EscapePromptProps> = ({
  isBreaking,
  progress,
  required,
  lastDirection,
  flashDirection,
  useWasd
}) => {
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const el = anchorRef.current;
    if (!el) return;
    const initial = usePlayerStore.getState();
    placeCue(el, initial.larvaScreenX, initial.larvaScreenY);
    const unsubscribe = usePlayerStore.subscribe((state, prev) => {
      if (state.larvaScreenX !== prev.larvaScreenX || state.larvaScreenY !== prev.larvaScreenY) {
        placeCue(el, state.larvaScreenX, state.larvaScreenY);
      }
    });
    // The play region resizes with the cabinet (portrait <-> desktop): re-place on resize.
    const field = el.parentElement;
    let observer: ResizeObserver | null = null;
    if (field && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        const s = usePlayerStore.getState();
        placeCue(el, s.larvaScreenX, s.larvaScreenY);
      });
      observer.observe(field);
    }
    return () => {
      unsubscribe();
      if (observer) observer.disconnect();
    };
  }, []);

  const next = nextEscapeDirection(lastDirection);
  const axis: [Dir, Dir] = next === "LEFT" || next === "RIGHT" ? ["LEFT", "RIGHT"] : ["UP", "DOWN"];
  const pipCount = Math.max(1, Math.min(14, required));
  const filled = isBreaking ? pipCount : Math.max(0, Math.min(pipCount, progress));

  const renderKey = (dir: Dir) => {
    const glyph = useWasd ? GLYPHS[dir].wasd : GLYPHS[dir].arrow;
    let state = "is-valid";
    if (isBreaking) state = "is-freed";
    else if (dir === next) state = "is-next";
    else if (dir === lastDirection) state = "is-spent";
    const flashing = flashDirection === dir;
    return (
      <motion.span
        key={dir}
        className={`silk-qte-key ${state} ${flashing ? "is-flash" : ""}`}
        animate={flashing ? { scale: 0.84 } : { scale: 1 }}
        transition={{ type: "spring", stiffness: 600, damping: 18 }}
      >
        {glyph}
      </motion.span>
    );
  };

  return (
    <div className="silk-qte-anchor" ref={anchorRef}>
      <motion.div
        className={`silk-qte ${isBreaking ? "silk-qte-freed" : ""}`}
        initial={{ opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.92 }}
        transition={{ type: "spring", stiffness: 520, damping: 28 }}
        role="status"
        aria-label={isBreaking ? "Web torn" : `Webbed: alternate directions to break free, ${filled} of ${pipCount}`}
      >
        <div className="silk-qte-title">{isBreaking ? "FREE!" : "BREAK FREE"}</div>
        <div className="silk-qte-row">
          {renderKey(axis[0])}
          {renderKey(axis[1])}
        </div>
        <div className="silk-qte-pips" aria-hidden="true">
          {Array.from({ length: pipCount }, (_, i) => (
            <i key={i} className={i < filled ? "is-on" : ""} />
          ))}
        </div>
      </motion.div>
    </div>
  );
};
