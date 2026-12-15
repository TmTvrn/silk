import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Trash2, Download } from "lucide-react";
import confetti from "canvas-confetti";
import { useShallow } from "zustand/react/shallow";
import { useOverlayStore } from "./hudStore";
import { useCursorStore } from "../cursor/useCursorStore";
import { GameEvent } from "../../core/events/GameEvents";
import { AshField } from "./AshField";

const GITHUB_URL = "https://github.com/stevencasteel/silk";
const MENU_SIZE = 4; // 0 retry · 1 github · 2 download · 3 clear

const VICTORY_CONFETTI = ["#10b981", "#34d399", "#a7f3d0", "#ffffff", "#f4ecdf", "#ffd27a"];

function GithubIcon({ size = 12 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      stroke="currentColor"
      strokeWidth="2.5"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
    </svg>
  );
}

interface StatCellProps {
  label: string;
  value: React.ReactNode;
  tone?: "win" | "loss" | "neutral";
  tickKey?: string;
}

const StatCell: React.FC<StatCellProps> = ({ label, value, tone = "neutral", tickKey }) => (
  <div className="silk-end-stat">
    <span className="silk-end-stat-label">{label}</span>
    <span key={tickKey} className={`silk-end-stat-value is-${tone} ${tickKey ? "led-spring-impact" : ""}`}>
      {value}
    </span>
  </div>
);

export const EndScreen: React.FC = () => {
  const {
    overlayTitle,
    overlaySubtitle,
    wins,
    losses,
    menuIndex,
    setMenuIndex,
    publishEvent,
    runStats
  } = useOverlayStore(
    useShallow((s) => ({
      overlayTitle: s.overlayTitle,
      overlaySubtitle: s.overlaySubtitle,
      wins: s.wins,
      losses: s.losses,
      menuIndex: s.menuIndex,
      setMenuIndex: s.setMenuIndex,
      publishEvent: s.publishEvent,
      runStats: s.runStats
    }))
  );

  const isDefeat = overlayTitle === "DEFEATED";
  const [staggerPhase, setStaggerPhase] = useState<number>(0);
  const [tickerWins, setTickerWins] = useState<number>(0);
  const [tickerLosses, setTickerLosses] = useState<number>(0);
  const revealedRef = useRef(false);

  const playTick = useCallback(() => publishEvent(GameEvent.UI_SFX_TICK, undefined), [publishEvent]);
  const playConfirm = useCallback(() => publishEvent(GameEvent.UI_SFX_CONFIRM, undefined), [publishEvent]);

  const handleRetry = useCallback(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "r" }));
  }, []);

  const handleClearStats = useCallback(() => {
    window.dispatchEvent(new CustomEvent("silk-clear-stats"));
    setTickerWins(0);
    setTickerLosses(0);
  }, []);

  const handleGithub = useCallback(() => {
    window.open(GITHUB_URL, "_blank");
  }, []);

  const handleDownloadSource = useCallback(() => {
    playConfirm();
    const link = document.createElement("a");
    link.href = "./silk_source_code.txt";
    link.download = "silk_source_code.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [playConfirm]);

  useEffect(() => {
    if (staggerPhase === 3) publishEvent(GameEvent.UI_SFX_REVEAL, undefined);
  }, [staggerPhase, publishEvent]);

  // Staged reveal: title → stats (tickers count up) → actions. Runs once; later stat changes
  // (e.g. CLEAR) just update the numbers without hiding the actions again.
  useEffect(() => {
    if (revealedRef.current) {
      const syncTimer = setTimeout(() => {
        setTickerWins(wins);
        setTickerLosses(losses);
      }, 0);
      return () => clearTimeout(syncTimer);
    }
    let tickTimeout: ReturnType<typeof setTimeout> | null = null;
    const t1 = setTimeout(() => setStaggerPhase(1), 120);
    const t2 = setTimeout(() => setStaggerPhase(2), 550);
    const t3 = setTimeout(() => {
      let currentW = 0;
      let currentL = 0;
      const getDelay = (current: number, target: number) => {
        if (target <= 1) return 140;
        const progress = current / target;
        return 22 + (200 - 22) * Math.pow(progress, 2);
      };
      const tickLosses = () => {
        if (currentL < losses) {
          const delay = getDelay(currentL, losses);
          currentL++;
          setTickerLosses(currentL);
          playTick();
          tickTimeout = setTimeout(tickLosses, delay);
        } else {
          revealedRef.current = true;
          setStaggerPhase(3);
        }
      };
      const tickWins = () => {
        if (currentW < wins) {
          const delay = getDelay(currentW, wins);
          currentW++;
          setTickerWins(currentW);
          playTick();
          tickTimeout = setTimeout(tickWins, delay);
        } else {
          tickTimeout = setTimeout(tickLosses, 90);
        }
      };
      tickWins();
    }, 900);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      if (tickTimeout) clearTimeout(tickTimeout);
    };
  }, [wins, losses, playTick]);

  // Victory: celebratory confetti. Defeat uses the CSS ash/ember field instead.
  useEffect(() => {
    if (isDefeat) return;
    const confettiCanvas = document.getElementById("confetti-canvas") as HTMLCanvasElement | null;
    if (!confettiCanvas) return;
    const myConfetti = confetti.create(confettiCanvas, { resize: true, useWorker: true });

    // Twin cannons fired from just outside the lower corners arc over the banner, so the dense
    // just-launched cluster never sits on screen.
    const fireBurst = () => {
      myConfetti({
        particleCount: 150,
        angle: 64,
        spread: 46,
        startVelocity: 72,
        origin: { x: -0.06, y: 1.08 },
        colors: VICTORY_CONFETTI
      });
      myConfetti({
        particleCount: 150,
        angle: 116,
        spread: 46,
        startVelocity: 72,
        origin: { x: 1.06, y: 1.08 },
        colors: VICTORY_CONFETTI
      });
    };
    fireBurst();
    const burstId = setInterval(fireBurst, 3200);

    let lane = 0;
    const LANES = 8;
    const rainId = setInterval(() => {
      for (let k = 0; k < 10; k++) {
        const l = (lane + k) % LANES;
        const x = (l / (LANES - 1)) * 0.8 + 0.1 + (Math.random() - 0.5) * 0.05;
        myConfetti({
          particleCount: 1,
          angle: 270 + (Math.random() - 0.5) * 10,
          spread: 15,
          startVelocity: 10 + Math.random() * 6,
          decay: 0.95,
          gravity: 0.7,
          scalar: 0.8,
          origin: { y: -0.05, x: Math.max(0.02, Math.min(0.98, x)) },
          colors: [VICTORY_CONFETTI[Math.floor(Math.random() * VICTORY_CONFETTI.length)]]
        });
      }
      lane = (lane + 3) % LANES;
    }, 180);

    return () => {
      clearInterval(burstId);
      clearInterval(rainId);
      myConfetti.reset();
    };
  }, [isDefeat]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const prev = code === "ArrowLeft" || code === "KeyA" || code === "ArrowUp" || code === "KeyW";
      const next = code === "ArrowRight" || code === "KeyD" || code === "ArrowDown" || code === "KeyS";
      if (prev) {
        e.preventDefault();
        playTick();
        setMenuIndex((menuIndex - 1 + MENU_SIZE) % MENU_SIZE);
      } else if (next) {
        e.preventDefault();
        playTick();
        setMenuIndex((menuIndex + 1) % MENU_SIZE);
      } else if (code === "Enter") {
        e.preventDefault();
        playConfirm();
        if (menuIndex === 0) handleRetry();
        else if (menuIndex === 1) handleGithub();
        else if (menuIndex === 2) handleDownloadSource();
        else if (menuIndex === 3) handleClearStats();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuIndex, setMenuIndex, playTick, playConfirm, handleRetry, handleGithub, handleDownloadSource, handleClearStats]);

  const hover = (index: number) => () => {
    setMenuIndex(index);
    playTick();
    useCursorStore.getState().setCursorType("button");
  };
  const unhover = () => useCursorStore.getState().setCursorType("default");

  const reveal = (phase: number, y = 10) => ({
    initial: { opacity: 0, y },
    animate: staggerPhase >= phase ? { opacity: 1, y: 0 } : { opacity: 0, y },
    transition: { type: "spring" as const, stiffness: 260, damping: 26 }
  });

  const hpLeft = `${Math.max(0, runStats.playerHp)}/${runStats.playerMaxHp}`;
  const weaverLeft = `${Math.round(Math.max(0, Math.min(1, runStats.weaverHpRatio)) * 100)}%`;

  return (
    <motion.div
      className={`overlay-root silk-end-root ${isDefeat ? "silk-end-defeat" : "silk-end-victory"} pointer-events-auto`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      {isDefeat ? (
        <AshField />
      ) : (
        <>
          <div className="silk-end-rays" aria-hidden="true" />
          <canvas id="confetti-canvas" className="silk-end-confetti" />
        </>
      )}

      <motion.div
        className="silk-end-band"
        initial={{ opacity: 0, scaleY: 0.6 }}
        animate={{ opacity: 1, scaleY: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 28 }}
      >
        <motion.div className="silk-end-thread" {...reveal(1, 0)}>
          <i />
        </motion.div>
        <motion.div className="silk-end-kicker" {...reveal(1, -6)}>
          {isDefeat ? "THE LARVA HAS FALLEN" : "THE WEAVER HAS FALLEN"}
        </motion.div>
        <motion.h1
          className="silk-end-title"
          initial={{ opacity: 0, scale: 1.25, letterSpacing: "0.5em" }}
          animate={
            staggerPhase >= 1
              ? { opacity: 1, scale: 1, letterSpacing: "0.16em" }
              : { opacity: 0, scale: 1.25, letterSpacing: "0.5em" }
          }
          transition={{ type: "spring", stiffness: 180, damping: 22 }}
        >
          {isDefeat ? "DEFEATED" : "VICTORY"}
        </motion.h1>
        <motion.p className="silk-end-subtitle" {...reveal(1, 6)}>
          {overlaySubtitle}
        </motion.p>
        <motion.div className="silk-end-thread" {...reveal(1, 0)}>
          <i />
        </motion.div>

        <motion.div className="silk-end-stats" {...reveal(2)}>
          <StatCell label="ALTITUDE" value={`${runStats.altitude} m`} />
          {isDefeat ? (
            <StatCell label="WEAVER HP" value={weaverLeft} tone="loss" />
          ) : (
            <StatCell label="HP LEFT" value={hpLeft} tone="win" />
          )}
          <StatCell label="WINS" value={tickerWins} tone="win" tickKey={`w-${tickerWins}`} />
          <StatCell label="LOSSES" value={tickerLosses} tone="loss" tickKey={`l-${tickerLosses}`} />
        </motion.div>

        <motion.div
          className="silk-end-actions"
          {...reveal(3, 8)}
          style={{ pointerEvents: staggerPhase >= 3 ? "auto" : "none" }}
        >
          <button
            onClick={handleRetry}
            onMouseEnter={hover(0)}
            onMouseLeave={unhover}
            className={`silk-end-retry ${menuIndex === 0 ? "is-focused" : ""}`}
          >
            {menuIndex === 0 && <span className="gameover-inline-arrow">▶</span>}
            <RotateCcw size={17} className="flex-shrink-0" />
            <span>RETRY</span>
            <span className="silk-end-retry-key">R</span>
            {menuIndex === 0 && <span className="gameover-inline-arrow">◀</span>}
          </button>

          <div className="silk-end-secondary">
            <button
              onClick={handleGithub}
              onMouseEnter={hover(1)}
              onMouseLeave={unhover}
              className={`silk-end-link ${menuIndex === 1 ? "is-focused" : ""}`}
            >
              <GithubIcon />
              <span>GITHUB</span>
            </button>
            <span className="silk-end-link-sep" aria-hidden="true">·</span>
            <button
              onClick={handleDownloadSource}
              onMouseEnter={hover(2)}
              onMouseLeave={unhover}
              className={`silk-end-link ${menuIndex === 2 ? "is-focused" : ""}`}
            >
              <Download size={12} strokeWidth={2.5} />
              <span>DOWNLOAD .TXT</span>
            </button>
            <span className="silk-end-link-sep" aria-hidden="true">·</span>
            <button
              onClick={handleClearStats}
              onMouseEnter={hover(3)}
              onMouseLeave={unhover}
              className={`silk-end-link ${menuIndex === 3 ? "is-focused" : ""}`}
            >
              <Trash2 size={12} strokeWidth={2.5} />
              <span>CLEAR</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};
