import React, { useEffect, useRef, useState } from "react";
import { usePlayerStore, useWeaverStore, useOverlayStore, useInputStore } from "./hudStore";
import { useShallow } from "zustand/react/shallow";
import { Heart } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { TitleScreen } from "./TitleScreen";
import { EndScreen } from "./EndScreen";
import { BossBar } from "./BossBar";
import { EscapePrompt } from "./EscapePrompt";
import { TensionMeter } from "./TensionMeter";
import { isWeaverBerserk } from "./hudSelectors";

interface CalibrationStepMeta {
  successTitle: string;
  activeTitle: string;
  renderKeys: (useWasd: boolean, isLeft: boolean, isRight: boolean) => React.ReactNode;
}

const CALIBRATION_STEPS: Record<number, CalibrationStepMeta> = {
  0: {
    successTitle: "STICK SUCCESSFUL!",
    activeTitle: "STICK TO WALL",
    renderKeys: (useWasd, isLeft, isRight) => (
      <>
        <motion.span
          animate={isLeft ? { scale: 0.85 } : { scale: 1 }}
          className={`keycap-box ${isLeft ? "keycap-used" : ""}`}
        >
          {useWasd ? "A" : "◀"}
        </motion.span>
        <motion.span
          animate={isRight ? { scale: 0.85 } : { scale: 1 }}
          className={`keycap-box ${isRight ? "keycap-used" : ""}`}
        >
          {useWasd ? "D" : "▶"}
        </motion.span>
      </>
    )
  }
};

const MAX_HP_LEDS = 5;
/**
 * Berserk onset call-out: a short, high-contrast plate that takes the place of the "S I L K"
 * mark above the altitude row, so the altitude stays readable the whole time.
 */
const BERSERK_BANNER_MS = 3000;

function AltitudeReadout({ berserk, banner }: { berserk: boolean; banner: boolean }) {
  const altitude = useOverlayStore((s) => s.altitude);
  return (
    <div
      className={`silk-alt ${berserk ? "is-berserk" : ""} ${banner ? "has-banner" : ""}`}
      aria-label={`Altitude ${altitude} metres`}
    >
      {banner ? (
        <motion.span
          key="berserk-plate"
          className="silk-berserk-plate"
          // Full strength from the first frame (only the scale slams in), so even a frame
          // caught mid-animation reads clearly.
          initial={{ opacity: 1, scale: 1.45 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 560, damping: 18 }}
          role="status"
          aria-label="Berserk: the Weaver is enraged"
        >
          <i className="silk-berserk-plate-hazard" aria-hidden="true" />
          <span className="silk-berserk-plate-text">BERSERK</span>
          <i className="silk-berserk-plate-hazard" aria-hidden="true" />
        </motion.span>
      ) : (
        <span className="silk-alt-mark">{berserk ? "ENRAGED" : "S I L K"}</span>
      )}
      <span className="silk-alt-row">
        <span className="silk-alt-label">ALT</span>
        <span className="silk-alt-value">{String(Math.min(9999, altitude)).padStart(4, "0")}</span>
        <span className="silk-alt-unit">M</span>
      </span>
    </div>
  );
}

export const HudOverlay: React.FC = () => {
  const [isWebBreaking, setIsWebBreaking] = useState<boolean>(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const handleWebBreak = () => {
      setIsWebBreaking(true);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setIsWebBreaking(false), 1300);
    };
    window.addEventListener("silk-web-break", handleWebBreak);
    return () => {
      window.removeEventListener("silk-web-break", handleWebBreak);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const { playerHp, isWebTrapped, escapeProgress, escapeRequired, lastEscapeDirection } = usePlayerStore(
    useShallow((s) => ({
      playerHp: s.playerHp,
      isWebTrapped: s.isWebTrapped,
      escapeProgress: s.escapeProgress,
      escapeRequired: s.escapeRequired,
      lastEscapeDirection: s.lastEscapeDirection
    }))
  );

  const { weaverHp, weaverMaxHp, weaverState } = useWeaverStore(
    useShallow((s) => ({
      weaverHp: s.weaverHp,
      weaverMaxHp: s.weaverMaxHp,
      weaverState: s.weaverState
    }))
  );

  const {
    traversalHint,
    traversalHintColor,
    traversalHintOpacity,
    overlayVisible,
    isPaused,
    awaitingGesture,
    bootStatus,
    calibrationStep,
    tutorialLearned,
    cinematic,
    matchSerial
  } = useOverlayStore(
    useShallow((s) => ({
      traversalHint: s.traversalHint,
      traversalHintColor: s.traversalHintColor,
      traversalHintOpacity: s.traversalHintOpacity,
      overlayVisible: s.overlayVisible,
      isPaused: s.isPaused,
      awaitingGesture: s.awaitingGesture,
      bootStatus: s.bootStatus,
      calibrationStep: s.calibrationStep,
      tutorialLearned: s.tutorialLearned,
      cinematic: s.cinematic,
      matchSerial: s.matchSerial
    }))
  );

  const [hpAnims, setHpAnims] = useState<string[]>(Array(MAX_HP_LEDS).fill(""));
  const [hurtShakeActive, setHurtShakeActive] = useState<boolean>(false);
  const prevHpRef = useRef(playerHp);

  const pressedKeys = useInputStore((state) => state.keysPressed);
  const [useWasd, setUseWasd] = useState<boolean>(false);

  // The wall tutorial is complete once calibration step 1 is reached or the player has clung to
  // a wall at least once this session (tutorialLearned survives match resets).
  const tutorialStep = calibrationStep >= 1 || tutorialLearned ? 1 : 0;
  const [displayedStep, setDisplayedStep] = useState<number>(tutorialStep);
  const stepSuccess = tutorialStep > displayedStep;

  const [activeStruggleDir, setActiveStruggleDir] = useState<string>("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (["w", "a", "s", "d"].includes(key)) {
        setUseWasd(true);
      } else if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
        setUseWasd(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const handleStruggleRegistered = (e: Event) => {
      const customEvent = e as CustomEvent<{ direction?: string }>;
      setActiveStruggleDir(customEvent.detail?.direction ?? "");
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setActiveStruggleDir(""), 180);
    };
    window.addEventListener("silk-web-struggle", handleStruggleRegistered);
    return () => {
      window.removeEventListener("silk-web-struggle", handleStruggleRegistered);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const isLeftPressed = !!(pressedKeys["a"] || pressedKeys["arrowleft"]);
  const isRightPressed = !!(pressedKeys["d"] || pressedKeys["arrowright"]);

  useEffect(() => {
    if (tutorialStep > displayedStep) {
      const timer = setTimeout(() => setDisplayedStep(tutorialStep), 1400);
      return () => clearTimeout(timer);
    } else if (tutorialStep < displayedStep) {
      const timer = setTimeout(() => setDisplayedStep(tutorialStep), 0);
      return () => clearTimeout(timer);
    }
  }, [tutorialStep, displayedStep]);

  useEffect(() => {
    const prevHP = prevHpRef.current;
    let shakeTimer: ReturnType<typeof setTimeout> | null = null;
    let animTimer: ReturnType<typeof setTimeout> | null = null;
    let deferredTimer: ReturnType<typeof setTimeout> | null = null;

    if (playerHp !== prevHP) {
      const tookDamage = playerHp < prevHP && prevHP !== -1;
      const healed = playerHp > prevHP && prevHP !== -1;

      if (tookDamage) {
        deferredTimer = setTimeout(() => setHurtShakeActive(true), 0);
        shakeTimer = setTimeout(() => setHurtShakeActive(false), 220);
      }

      const nextCls = Array<string>(MAX_HP_LEDS).fill("");
      for (let i = 0; i < MAX_HP_LEDS; i++) {
        if (tookDamage && i === playerHp) {
          nextCls[i] = "led-shaking-die";
        } else if (healed && i === playerHp - 1) {
          nextCls[i] = "led-elastic-spring";
        } else if (tookDamage && i < playerHp) {
          nextCls[i] = "led-spring-impact";
        }
      }

      const applyTimer = setTimeout(() => setHpAnims(nextCls), 0);
      prevHpRef.current = playerHp;
      animTimer = setTimeout(() => setHpAnims(Array(MAX_HP_LEDS).fill("")), 500);

      return () => {
        clearTimeout(applyTimer);
        if (shakeTimer) clearTimeout(shakeTimer);
        if (animTimer) clearTimeout(animTimer);
        if (deferredTimer) clearTimeout(deferredTimer);
      };
    }
  }, [playerHp]);

  // Berserk onset announcement.
  const isBerserk = isWeaverBerserk(weaverHp, weaverMaxHp, weaverState);
  const prevBerserkRef = useRef(isBerserk);
  const [showBerserkBanner, setShowBerserkBanner] = useState<boolean>(false);
  useEffect(() => {
    const was = prevBerserkRef.current;
    prevBerserkRef.current = isBerserk;
    if (!was && isBerserk) {
      const on = setTimeout(() => setShowBerserkBanner(true), 0);
      const off = setTimeout(() => setShowBerserkBanner(false), BERSERK_BANNER_MS);
      return () => {
        clearTimeout(on);
        clearTimeout(off);
      };
    }
    if (!isBerserk) {
      const off = setTimeout(() => setShowBerserkBanner(false), 0);
      return () => clearTimeout(off);
    }
  }, [isBerserk]);

  const isBooting = bootStatus !== "READY" && !awaitingGesture;
  const showBootScreen = bootStatus !== "READY" || awaitingGesture;

  const inCinematic = cinematic !== "NONE";
  const suppressPrompts = inCinematic || overlayVisible || playerHp <= 0;
  const isCriticalHp = playerHp <= 1 && !overlayVisible;
  // Danger colouring holds from 1 HP through death and under the end screen; only GAME_RESET
  // (playerHp back to full) returns the HP readout to green.
  const isDangerHp = playerHp <= 1;
  const showDanger = isCriticalHp;
  const showBerserkFx = isBerserk && !overlayVisible && !inCinematic;
  const showEscape = (isWebTrapped || isWebBreaking) && !suppressPrompts;

  const activeStep = suppressPrompts || isWebTrapped ? undefined : CALIBRATION_STEPS[displayedStep];
  const showBerserkCallout = showBerserkBanner && showBerserkFx;

  return (
    <>
      {showBootScreen ? (
        <TitleScreen useWasd={useWasd} />
      ) : (
        <div className={`hud-root select-none pointer-events-none ${overlayVisible ? "is-dimmed" : ""}`}>
          <div
            className={`silk-danger-vignette ${showDanger ? "is-on" : ""} ${playerHp <= 0 ? "is-dead" : ""}`}
            aria-hidden="true"
          />
          <div className={`silk-berserk-glow ${showBerserkFx ? "is-on" : ""}`} aria-hidden="true" />
          <div className={`silk-letterbox ${inCinematic ? "is-on" : ""}`} aria-hidden="true">
            <div className="silk-letterbox-bar silk-letterbox-top" />
            <div className="silk-letterbox-bar silk-letterbox-bottom">
              <span className="silk-letterbox-caption">
                {cinematic === "WEAVER_DEATH" ? "THE WEAVER FALLS" : cinematic === "PLAYER_DEATH" ? "THE LINE SNAPS" : ""}
              </span>
            </div>
          </div>

          <div
            className={`cabinet-header-panel ${showBerserkFx ? "is-berserk" : ""} ${
              (isCriticalHp && playerHp > 0) || hurtShakeActive ? "hud-stress-shiver" : ""
            }`}
          >
            <div
              className={`silk-player ${isDangerHp ? "is-danger" : ""} ${
                isCriticalHp && playerHp > 0 ? "is-critical" : ""
              } ${playerHp <= 0 ? "is-dead" : ""}`}
            >
              <span className="silk-hud-label silk-hud-label-player">
                <Heart size={12} fill="currentColor" className="silk-hud-label-icon" />
                PLAYER HP
              </span>
              <div className="hud-hp-row">
                {Array.from({ length: MAX_HP_LEDS }, (_, i) => {
                  const isLit = i < playerHp;
                  const isLastLife = isLit && playerHp === 1;
                  const isDead = playerHp <= 0;
                  return (
                    <div
                      key={i}
                      className={`led-dot silk-hp-led ${
                        isLastLife
                          ? `led-red ${overlayVisible ? "" : "silk-hp-led-critical"}`
                          : isLit
                            ? "led-green"
                            : isDead
                              ? "silk-hp-led-dead"
                              : ""
                      } ${hpAnims[i]}`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="header-center">
              <AnimatePresence mode="wait">
                {activeStep && !showBerserkCallout ? (
                  <motion.div
                    key={`step-${displayedStep}-${stepSuccess ? "ok" : "todo"}`}
                    initial={{ opacity: 1, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ type: "spring", stiffness: 350, damping: 25 }}
                    className={`silk-prompt ${stepSuccess ? "is-success" : ""}`}
                  >
                    <div className="silk-prompt-keys">
                      {activeStep.renderKeys(useWasd, isLeftPressed, isRightPressed)}
                      <div
                        className={`led-dot silk-prompt-led ${
                          stepSuccess ? "led-green led-elastic-spring" : "led-yellow"
                        }`}
                      />
                    </div>
                    <span className="silk-prompt-label">
                      {stepSuccess ? activeStep.successTitle : activeStep.activeTitle}
                    </span>
                  </motion.div>
                ) : (
                  <motion.div
                    key="altitude"
                    // Header readouts enter at full strength: a frame caught mid-transition
                    // must never show a faded HUD.
                    initial={{ opacity: 1, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.2 }}
                  >
                    <AltitudeReadout berserk={showBerserkFx} banner={showBerserkCallout} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <BossBar key={`boss-${matchSerial}`} />
            <div className="silk-header-hazard" aria-hidden="true" />
          </div>

          {/* Play-region layer (same box as the canvas): the web-trap cue is pinned to the larva. */}
          <div className="silk-playfield-layer">
            <AnimatePresence>
              {showEscape && (
                <EscapePrompt
                  key="escape"
                  isBreaking={isWebBreaking && !isWebTrapped}
                  progress={escapeProgress}
                  required={escapeRequired}
                  lastDirection={lastEscapeDirection}
                  flashDirection={activeStruggleDir}
                  useWasd={useWasd}
                />
              )}
            </AnimatePresence>
          </div>

          <div className="hud-bottom">
            {!isWebTrapped && !suppressPrompts && (
              <div
                className="hud-hint"
                style={{
                  opacity: traversalHintOpacity,
                  color: traversalHintColor,
                  borderColor: traversalHintColor
                }}
              >
                {traversalHint}
              </div>
            )}
          </div>

          <div className="cabinet-footer-panel">
            <TensionMeter key={`meter-${matchSerial}`} />
          </div>
        </div>
      )}

      <AnimatePresence>{overlayVisible && <EndScreen key="end-screen" />}</AnimatePresence>

      {isPaused && !isBooting && !awaitingGesture && (
        <div
          className="overlay-root font-mono pointer-events-auto flex items-center justify-center"
          style={{ background: "rgba(12, 13, 17, 0.65)" }}
        >
          <div className="flex flex-col items-center justify-center text-center animate-bounce-short">
            <h1
              className="text-3xl font-black tracking-[0.25em] paused-title-glow"
              style={{ color: "var(--accent-tension)" }}
            >
              PAUSED
            </h1>
            <p className="text-[11px] text-zinc-400 tracking-[0.15em] uppercase mt-2">
              PRESS 'P' TO RESUME
            </p>
          </div>
        </div>
      )}
    </>
  );
};
