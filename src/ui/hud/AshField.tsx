import React from "react";

/**
 * Defeat atmosphere: slow falling ash with a few rising embers. Pure CSS animation over a fixed,
 * deterministic particle set (no per-frame JS, no allocation), kept inside the cabinet frame.
 */
interface Mote {
  left: string;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
  color: string;
}

function hash(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const ASH_COLORS = ["#a39b92", "#857d75", "#bdb4aa", "#6c655f"];
const EMBER_COLORS = ["#ff8a3d", "#ff5a1f", "#ffc06b"];

const ASH: Mote[] = Array.from({ length: 40 }, (_, i) => {
  const duration = 8 + hash(i, 1) * 6;
  return {
    left: `${(8 + hash(i, 2) * 84).toFixed(2)}%`,
    size: 2.5 + hash(i, 3) * 3.5,
    duration,
    delay: -hash(i, 4) * duration,
    drift: (hash(i, 5) - 0.5) * 44,
    opacity: 0.45 + hash(i, 6) * 0.35,
    color: ASH_COLORS[i % ASH_COLORS.length]
  };
});

const EMBERS: Mote[] = Array.from({ length: 22 }, (_, i) => {
  const duration = 5 + hash(i, 7) * 4;
  return {
    left: `${(10 + hash(i, 8) * 80).toFixed(2)}%`,
    size: 2.2 + hash(i, 9) * 2.4,
    duration,
    delay: -hash(i, 10) * duration,
    drift: (hash(i, 11) - 0.5) * 40,
    opacity: 0.7 + hash(i, 12) * 0.3,
    color: EMBER_COLORS[i % EMBER_COLORS.length]
  };
});

function moteStyle(m: Mote): React.CSSProperties {
  return {
    left: m.left,
    width: `${m.size.toFixed(2)}px`,
    height: `${m.size.toFixed(2)}px`,
    background: m.color,
    animationDuration: `${m.duration.toFixed(2)}s`,
    animationDelay: `${m.delay.toFixed(2)}s`,
    ["--dx" as string]: `${m.drift.toFixed(1)}px`,
    ["--o" as string]: m.opacity.toFixed(2),
    ["--glow" as string]: m.color
  };
}

export const AshField: React.FC = () => (
  <div className="silk-ash-field" aria-hidden="true">
    {ASH.map((m, i) => (
      <span key={`a-${i}`} className="silk-ash" style={moteStyle(m)} />
    ))}
    {EMBERS.map((m, i) => (
      <span key={`e-${i}`} className="silk-ember" style={moteStyle(m)} />
    ))}
  </div>
);
