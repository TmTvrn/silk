import React, { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { usePlayerStore } from "./hudStore";
import { GAMEPLAY_TUNING } from "../../core/engine/ArenaConfig";

/** Fling stage thresholds (PlayerStateUtils.triggerFling): stage 2 >= 0.427, stage 3 >= 0.8. */
const STAGE2 = 0.427;
const STAGE3 = 0.8;
/** LINE integrity: the third tether-strain strike snaps the line (TetherStrainSystem). */
const LINE_SEGMENTS = 3;
/** Reel capacity floor: the faint "reach" outline never collapses to nothing. */
const MIN_CAPACITY = 0.15;
const STAGE_COLORS = {
  1: { fill: "linear-gradient(90deg, #15803d, #22c55e)", glow: "rgba(34, 197, 94, 0.55)" },
  2: { fill: "linear-gradient(90deg, #b45309, #f5a524)", glow: "rgba(245, 165, 36, 0.7)" },
  3: { fill: "linear-gradient(90deg, #be123c, #ff2d55 70%, #ff7a9a)", glow: "rgba(255, 45, 85, 0.95)" }
} as const;

/**
 * Footer tension meter. The faint outlined region is the reel capacity (the maximum tension the
 * current line length allows); the bright fill is live tension, coloured by fling stage. Driven
 * straight from PlayerKinematicsSystem's per-frame "silk-tension-render-tick" without React
 * re-renders. Widths are applied without CSS transitions so every frame shows the true value,
 * and "silk-hud-reset" (match reset / death) snaps the meter back to slack.
 */
export const TensionMeter: React.FC = () => {
  const { lineStrikes, lineSnapped } = usePlayerStore(
    useShallow((s) => ({ lineStrikes: s.lineStrikes, lineSnapped: s.lineSnapped }))
  );
  const intact = lineSnapped ? 0 : Math.max(0, LINE_SEGMENTS - lineStrikes);
  const lineTone = lineSnapped ? "is-snapped" : lineStrikes > 0 ? "is-strained" : "is-intact";
  const rootRef = useRef<HTMLDivElement | null>(null);
  const liveRef = useRef<HTMLDivElement | null>(null);
  const capRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const tensionConfig = GAMEPLAY_TUNING.PLAYER.TENSION;
    const minLen = GAMEPLAY_TUNING.REEL.MIN_LENGTH;
    const maxLen = GAMEPLAY_TUNING.REEL.MAX_LENGTH;
    let lastLive = -1;
    let lastCap = -1;
    let lastStage = 0;
    let capacity = MIN_CAPACITY;

    const apply = (tension: number) => {
      const live = Math.round(tension * 1000) / 10;
      const cap = Math.round(Math.max(capacity, tension) * 1000) / 10;
      const stage = tension >= STAGE3 ? 3 : tension >= STAGE2 ? 2 : 1;

      if (liveRef.current && live !== lastLive) {
        liveRef.current.style.width = `${live}%`;
        lastLive = live;
      }
      if (capRef.current && cap !== lastCap) {
        capRef.current.style.width = `${cap}%`;
        lastCap = cap;
      }
      if (stage !== lastStage && liveRef.current && rootRef.current) {
        const colors = STAGE_COLORS[stage];
        liveRef.current.style.background = colors.fill;
        liveRef.current.style.boxShadow = `0 0 10px ${colors.glow}, 0 0 2px ${colors.glow}`;
        rootRef.current.dataset.stage = String(stage);
        lastStage = stage;
      }
    };

    const handleTensionTick = (e: Event) => {
      const detail = (e as CustomEvent<{ tension?: number; maxLength?: number }>).detail;
      if (!detail) return;
      const tension = Math.max(0, Math.min(1, detail.tension ?? 0));

      if (typeof detail.maxLength === "number") {
        const reelProgress = (detail.maxLength - minLen) / Math.max(0.001, maxLen - minLen);
        const maxAch = tensionConfig.MAX_ACHIEVABLE_TENSION;
        capacity = Math.max(MIN_CAPACITY, Math.min(maxAch, reelProgress * maxAch));
      }
      apply(tension);
    };

    // Match reset or the line snapping on death: drop straight to slack, no carried-over fill.
    const handleHudReset = (e: Event) => {
      const reason = (e as CustomEvent<{ reason?: string }>).detail?.reason;
      if (reason === "reset") capacity = MIN_CAPACITY;
      apply(0);
    };

    apply(0);
    window.addEventListener("silk-tension-render-tick", handleTensionTick);
    window.addEventListener("silk-hud-reset", handleHudReset);
    return () => {
      window.removeEventListener("silk-tension-render-tick", handleTensionTick);
      window.removeEventListener("silk-hud-reset", handleHudReset);
    };
  }, []);

  return (
    <div className="silk-meter" ref={rootRef} data-stage="1">
      <span className="silk-meter-title">TENSION</span>
      <div className="silk-meter-body">
        <div className="silk-meter-track">
          <div className="silk-meter-zone silk-meter-zone-2" />
          <div className="silk-meter-zone silk-meter-zone-3" />
          <div className="silk-meter-cap" ref={capRef} />
          <div className="silk-meter-live" ref={liveRef} />
          <div className="silk-meter-grid" />
          <div className="silk-meter-marker silk-meter-marker-2" />
          <div className="silk-meter-marker silk-meter-marker-3" />
        </div>
        <div className="silk-meter-labels">
          <span className="silk-meter-label silk-meter-label-1">SLACK</span>
          <span className="silk-meter-label silk-meter-label-2">TAUT</span>
          <span className="silk-meter-label silk-meter-label-3">OVERLOAD</span>
        </div>
      </div>
      <div
        className={`silk-line ${lineTone}`}
        title="Line integrity: each overload strike cracks a segment; the third snaps the tether"
        aria-label={lineSnapped ? "Line snapped" : `Line integrity ${intact} of ${LINE_SEGMENTS}`}
      >
        <span className="silk-line-label">
          {lineSnapped ? (
            "SNAPPED"
          ) : (
            <>
              LINE <b className="silk-line-count">{intact}/{LINE_SEGMENTS}</b>
            </>
          )}
        </span>
        <div className="silk-line-leds">
          {Array.from({ length: LINE_SEGMENTS }, (_, idx) => {
            // Segments are lost from the right, like the HP pips. Keyed on state so the crack /
            // break animation replays on the pip that just changed.
            const state = lineSnapped ? "broken" : idx >= intact ? "struck" : "intact";
            return <div key={`${idx}-${state}`} className={`silk-line-pip is-${state}`} />;
          })}
        </div>
      </div>
    </div>
  );
};
