import React, { useCallback, useEffect, useId } from "react";
import { motion } from "framer-motion";
import { Unlock, Loader2 } from "lucide-react";
import { useOverlayStore, useInputStore } from "./hudStore";
import { useCursorStore } from "../cursor/useCursorStore";
import { GameEvent } from "../../core/events/GameEvents";
import { SourceLinks } from "./SourceLinks";

/**
 * Title / gesture gate. The SILK wordmark is drawn as stroked silk thread; the stem of the "I"
 * is the same strand that hangs from the top of the shaft and carries the larva below it.
 * Geometry is in SVG user units inside a 372 x 236 view box.
 */
const VIEW_W = 372;
const VIEW_H = 236;
const THREAD_X = 128;
const THREAD_LEFT_PCT = `${((THREAD_X / VIEW_W) * 100).toFixed(3)}%`;

const LETTER_PATHS = [
  // S
  "M78 31 C72 19 59 14 45 14 C26 14 13 24 13 40 C13 57 28 62 45 65 C63 68 79 75 79 92 C79 109 64 116 45 116 C28 116 15 110 10 98",
  // I (the hanging strand)
  "M128 14 L128 116",
  // L
  "M178 14 L178 116 L242 116",
  // K
  "M290 14 L290 116 M356 14 L294 70 M314 52 L360 116"
];

const BOOT_STAGES = ["CORE", "WORLD", "ENTITIES", "SHADERS"];

interface KeycapProps {
  label: string;
  active: boolean;
}

const Keycap: React.FC<KeycapProps> = ({ label, active }) => (
  <motion.span
    animate={active ? { scale: 0.86 } : { scale: 1 }}
    className={`silk-keycap ${active ? "silk-keycap-active" : ""}`}
  >
    {label}
  </motion.span>
);

export function SilkWordmark() {
  const uid = useId().replace(/:/g, "");
  const bodyGrad = `silk-body-${uid}`;
  const cocoonGrad = `silk-cocoon-${uid}`;

  return (
    <svg
      className="silk-wordmark"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="SILK"
    >
      <defs>
        {/* User-space units: the I is a zero-width path, so a bounding-box gradient would vanish. */}
        <linearGradient id={bodyGrad} gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="122">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#f1e9dc" />
          <stop offset="100%" stopColor="#c8bdad" />
        </linearGradient>
        <radialGradient id={cocoonGrad} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="55%" stopColor="#e6ddcf" />
          <stop offset="100%" stopColor="#9d9488" />
        </radialGradient>
      </defs>

      {/* Strand entering the top of the I from the thread above the wordmark. */}
      <line x1={THREAD_X} y1="0" x2={THREAD_X} y2="14" className="silk-thread-stroke" />

      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        {LETTER_PATHS.map((d, i) => (
          <path key={`o-${i}`} d={d} stroke="#05060a" strokeOpacity="0.9" strokeWidth="20" />
        ))}
        {LETTER_PATHS.map((d, i) => (
          <path key={`r-${i}`} d={d} stroke="rgba(170, 236, 255, 0.75)" strokeWidth="15.5" />
        ))}
        {LETTER_PATHS.map((d, i) => (
          <path key={`b-${i}`} d={d} stroke={`url(#${bodyGrad})`} strokeWidth="12" />
        ))}
        {LETTER_PATHS.map((d, i) => (
          <path
            key={`s-${i}`}
            d={d}
            className="silk-wordmark-sheen"
            stroke="#ffffff"
            strokeOpacity="0.9"
            strokeWidth="2.2"
            strokeDasharray="46 5 10 5"
            transform="translate(-2.4 -1.8)"
          />
        ))}
      </g>

      {/* The larva, hanging from the I and swaying on its strand. */}
      <g className="silk-cocoon-swing">
        <line x1={THREAD_X} y1="116" x2={THREAD_X} y2="181" className="silk-thread-stroke" />
        <ellipse
          cx={THREAD_X}
          cy="203"
          rx="11.5"
          ry="22"
          fill={`url(#${cocoonGrad})`}
          stroke="rgba(190, 245, 255, 0.95)"
          strokeWidth="1.8"
          className="silk-cocoon-body"
        />
        <path
          d={`M${THREAD_X - 10} 193 Q${THREAD_X} 197 ${THREAD_X + 10} 193 M${THREAD_X - 11} 204 Q${THREAD_X} 208 ${THREAD_X + 11} 204 M${THREAD_X - 9} 215 Q${THREAD_X} 219 ${THREAD_X + 9} 215`}
          fill="none"
          stroke="rgba(90, 80, 70, 0.45)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export const TitleScreen: React.FC<{ useWasd: boolean }> = ({ useWasd }) => {
  const bootStatus = useOverlayStore((s) => s.bootStatus);
  const awaitingGesture = useOverlayStore((s) => s.awaitingGesture);
  const bootPhase = useOverlayStore((s) => s.bootPhase);
  const loadingProgress = useOverlayStore((s) => s.loadingProgress);
  const publishEvent = useOverlayStore((s) => s.publishEvent);
  const pressedKeys = useInputStore((s) => s.keysPressed);

  const isLeftPressed = !!(pressedKeys["a"] || pressedKeys["arrowleft"]);
  const isRightPressed = !!(pressedKeys["d"] || pressedKeys["arrowright"]);
  const isUpPressed = !!(pressedKeys["w"] || pressedKeys["arrowup"]);

  const isFullyLoaded = bootStatus === "READY" && awaitingGesture;
  const isFinished = isFullyLoaded || bootStatus === "READY";
  const progressPct = isFinished ? 100 : Math.round(Math.max(0, Math.min(1, loadingProgress)) * 100);
  const currentStage = Math.min(bootPhase, BOOT_STAGES.length - 1);

  const handleProceed = useCallback(() => {
    if (!(bootStatus === "READY" && awaitingGesture)) return;
    // AudioSystem already plays the confirm chime on USER_GESTURE_REGISTERED; publishing
    // UI_SFX_CONFIRM as well double-schedules the synth (Tone "start time" error).
    publishEvent(GameEvent.USER_GESTURE_REGISTERED, undefined);
    useOverlayStore.getState().setAwaitingGesture(false);
    useOverlayStore.getState().setBootStatus("READY");
    useCursorStore.getState().setCursorType("default");
    const canvas = document.querySelector("canvas");
    if (canvas) canvas.focus();
  }, [bootStatus, awaitingGesture, publishEvent]);

  useEffect(() => {
    if (!isFullyLoaded) return;
    const handleStartOnKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter" || e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        handleProceed();
      }
    };
    window.addEventListener("keydown", handleStartOnKey);
    return () => window.removeEventListener("keydown", handleStartOnKey);
  }, [isFullyLoaded, handleProceed]);

  return (
    <div className="overlay-root silk-title-root pointer-events-auto">
      <div className="silk-title-thread" aria-hidden="true">
        <div className="silk-title-thread-line" style={{ left: THREAD_LEFT_PCT }} />
      </div>

      <motion.div
        className="silk-title-hero"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <SilkWordmark />
      </motion.div>

      <p className="silk-title-pitch">
        You are tethered to the thing trying to kill you.
        <span className="silk-title-pitch-accent">Tension is your only weapon.</span>
      </p>

      <div className="silk-title-controls">
        <div className="silk-title-step">
          <div className="silk-title-step-icon">
            <Keycap label={useWasd ? "A" : "◀"} active={isLeftPressed} />
            <Keycap label={useWasd ? "D" : "▶"} active={isRightPressed} />
          </div>
          <span className="silk-title-step-label">CLING TO A WALL</span>
        </div>
        <div className="silk-title-step-sep" aria-hidden="true" />
        <div className="silk-title-step">
          <div className="silk-title-step-icon">
            <span className="silk-mini-meter" aria-hidden="true">
              <i className="silk-mini-meter-1" />
              <i className="silk-mini-meter-2" />
              <i className="silk-mini-meter-3" />
            </span>
          </div>
          <span className="silk-title-step-label">HOLD TO STRETCH</span>
        </div>
        <div className="silk-title-step-sep" aria-hidden="true" />
        <div className="silk-title-step">
          <div className="silk-title-step-icon">
            <svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true">
              <path
                d="M3 19 L24 4 M16 4 L24 4 L24 12"
                fill="none"
                stroke="#ff4f6d"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="silk-title-step-label">LET GO TO FLING</span>
        </div>
      </div>
      <div className="silk-title-footnote">
        <Keycap label={useWasd ? "W" : "▲"} active={isUpPressed} />
        <span>REEL IN</span>
        <span className="silk-title-footnote-dot">·</span>
        <span>STAGE-3 FLINGS WOUND THE WEAVER</span>
      </div>

      <div className="silk-title-cta-wrap">
        {isFullyLoaded ? (
          <motion.button
            onClick={handleProceed}
            onMouseEnter={() => useCursorStore.getState().setCursorType("button")}
            onMouseLeave={() => useCursorStore.getState().setCursorType("default")}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="silk-cta pointer-events-auto"
          >
            <Unlock size={15} className="silk-cta-icon" />
            <span className="silk-cta-label">PROCEED TO SHAFT</span>
          </motion.button>
        ) : (
          <button disabled className="silk-cta silk-cta-disabled">
            <Loader2 size={15} className="animate-spin" />
            <span className="silk-cta-label">LOADING {progressPct}%</span>
          </button>
        )}
        <span className="silk-title-cta-hint">{isFullyLoaded ? "PRESS ENTER" : " "}</span>
      </div>

      <div className="silk-title-spacer" />

      {/* Quiet footer: project links and the record reset live here, never on an end screen. */}
      <SourceLinks variant="title" />

      <div className="silk-boot-strip" aria-label="Boot progress">
        <div className="silk-boot-stages">
          {BOOT_STAGES.map((label, i) => {
            const done = isFinished || i < currentStage;
            const active = !isFinished && i === currentStage;
            return (
              <span
                key={label}
                className={`silk-boot-stage ${done ? "is-done" : ""} ${active ? "is-active" : ""}`}
              >
                <i />
                {label}
              </span>
            );
          })}
          <span className="silk-boot-pct">{progressPct}%</span>
        </div>
        <div className="silk-boot-track">
          <div className="silk-boot-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>
    </div>
  );
};
