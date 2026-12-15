import React from "react";

/**
 * Victory atmosphere, in-fiction: severed strands of the Weaver's silk drift down the shaft,
 * glowing faintly, while gold motes from its broken hourglass rise and wink out. Pure CSS
 * animation over a fixed, deterministic set (no per-frame JS, no allocation), kept inside the
 * cabinet frame.
 */
interface Strand {
  left: string;
  length: number;
  duration: number;
  delay: number;
  drift: number;
  tilt: number;
  opacity: number;
}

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

const MOTE_COLORS = ["#ffd27a", "#ffe9b0", "#f5b84a", "#fff4d6"];

const STRANDS: Strand[] = Array.from({ length: 20 }, (_, i) => {
  const duration = 9 + hash(i, 21) * 7;
  return {
    left: `${(8 + hash(i, 22) * 84).toFixed(2)}%`,
    length: 40 + hash(i, 23) * 100,
    duration,
    delay: -hash(i, 24) * duration,
    drift: (hash(i, 25) - 0.5) * 44,
    tilt: 8 + hash(i, 26) * 14,
    opacity: 0.45 + hash(i, 27) * 0.45
  };
});

const MOTES: Mote[] = Array.from({ length: 30 }, (_, i) => {
  const duration = 6 + hash(i, 31) * 6;
  return {
    left: `${(8 + hash(i, 32) * 84).toFixed(2)}%`,
    size: 2.6 + hash(i, 33) * 2.8,
    duration,
    delay: -hash(i, 34) * duration,
    drift: (hash(i, 35) - 0.5) * 50,
    opacity: 0.55 + hash(i, 36) * 0.45,
    color: MOTE_COLORS[i % MOTE_COLORS.length]
  };
});

function strandStyle(s: Strand): React.CSSProperties {
  return {
    left: s.left,
    height: `${s.length.toFixed(1)}px`,
    animationDuration: `${s.duration.toFixed(2)}s`,
    animationDelay: `${s.delay.toFixed(2)}s`,
    ["--dx" as string]: `${s.drift.toFixed(1)}px`,
    ["--tilt" as string]: `${s.tilt.toFixed(1)}deg`,
    ["--o" as string]: s.opacity.toFixed(2)
  };
}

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

export const SilkFall: React.FC = () => (
  <div className="silk-fall-field" aria-hidden="true">
    {STRANDS.map((s, i) => (
      <span key={`s-${i}`} className="silk-strand" style={strandStyle(s)} />
    ))}
    {MOTES.map((m, i) => (
      <span key={`m-${i}`} className="silk-mote" style={moteStyle(m)} />
    ))}
  </div>
);
