import React, { useId } from "react";
import { motion } from "framer-motion";

/**
 * Victory payoff art (pure SVG + CSS, no assets):
 *  - VictorySigil: the Weaver's hourglass split along a jagged fracture, dawn light blazing
 *    through the crack and gold shards dropping out of it.
 *  - VictoryAscent: the larva reeled up toward the light on a fresh white-gold thread.
 */

/** Jagged fracture through the hourglass (sigil view box 120 x 100). */
const CRACK = "58,0 51,22 64,40 53,58 67,76 57,100";
const LEFT_CLIP = `0,0 ${CRACK} 0,100`;
const RIGHT_CLIP = `120,0 ${CRACK} 120,100`;

/** The hourglass: two bowls meeting at a narrow waist. */
const HOURGLASS =
  "M30 10 L90 10 Q88 32 64 47 L64 53 Q88 68 90 90 L30 90 Q32 68 56 53 L56 47 Q32 32 30 10 Z";

const SHARDS: ReadonlyArray<{ d: string; x: number; delay: number; spin: number }> = [
  { d: "M0 0 L5 1 L2 6 Z", x: 52, delay: 0.9, spin: 160 },
  { d: "M0 0 L4 0 L3 5 Z", x: 61, delay: 1.5, spin: -200 },
  { d: "M0 0 L6 2 L1 4 Z", x: 57, delay: 2.1, spin: 120 },
  { d: "M0 0 L3 1 L2 4 Z", x: 65, delay: 2.7, spin: -140 }
];

export const VictorySigil: React.FC = () => {
  const uid = useId().replace(/:/g, "");
  const shellGrad = `vs-shell-${uid}`;
  const leftClip = `vs-left-${uid}`;
  const rightClip = `vs-right-${uid}`;
  const crackGlow = `vs-glow-${uid}`;
  const split = { type: "spring" as const, stiffness: 140, damping: 12, delay: 0.35 };

  return (
    <div className="silk-victory-sigil" aria-hidden="true">
      <span className="silk-victory-sigil-halo" />
      <svg viewBox="0 0 120 100" className="silk-victory-sigil-svg">
        <defs>
          <linearGradient id={shellGrad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8f63e8" />
            <stop offset="48%" stopColor="#5a2fb0" />
            <stop offset="100%" stopColor="#2c1263" />
          </linearGradient>
          <clipPath id={leftClip}>
            <polygon points={LEFT_CLIP} />
          </clipPath>
          <clipPath id={rightClip}>
            <polygon points={RIGHT_CLIP} />
          </clipPath>
          <filter id={crackGlow} x="-50%" y="-20%" width="200%" height="140%">
            <feGaussianBlur stdDeviation="3.2" />
          </filter>
        </defs>

        {/* Dawn light leaking through the fracture: a soft bloom plus a white-hot core. */}
        <motion.g
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0.85] }}
          transition={{ duration: 0.9, delay: 0.3, times: [0, 0.35, 1] }}
        >
          <polyline
            points={CRACK}
            fill="none"
            stroke="#ffd27a"
            strokeWidth="9"
            strokeLinejoin="round"
            filter={`url(#${crackGlow})`}
          />
          <polyline points={CRACK} fill="none" stroke="#fffaf0" strokeWidth="2.4" strokeLinejoin="round" />
        </motion.g>

        <motion.g
          initial={{ x: 0, y: 0, rotate: 0 }}
          animate={{ x: -6, y: -2, rotate: -7 }}
          transition={split}
        >
          <g clipPath={`url(#${leftClip})`}>
            <path d={HOURGLASS} fill={`url(#${shellGrad})`} stroke="#ffe3a3" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M38 16 L50 16 Q48 28 40 34" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </motion.g>
        <motion.g
          initial={{ x: 0, y: 0, rotate: 0 }}
          animate={{ x: 6, y: 3, rotate: 6 }}
          transition={split}
        >
          <g clipPath={`url(#${rightClip})`}>
            <path d={HOURGLASS} fill={`url(#${shellGrad})`} stroke="#ffe3a3" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M66 62 L74 70 M78 74 L82 84" fill="none" stroke="rgba(20,6,40,0.8)" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        </motion.g>

        {/* Gold shards shaken loose, dropping out of the crack. */}
        {SHARDS.map((s, i) => (
          <path
            key={i}
            d={s.d}
            className="silk-victory-shard"
            fill="#ffd98a"
            style={
              {
                transform: `translate(${s.x}px, 58px)`,
                animationDelay: `${s.delay}s`,
                ["--spin" as string]: `${s.spin}deg`,
                ["--x" as string]: `${s.x}px`
              } as React.CSSProperties
            }
          />
        ))}
      </svg>
    </div>
  );
};

export const VictoryAscent: React.FC = () => {
  const uid = useId().replace(/:/g, "");
  const bodyGrad = `va-body-${uid}`;

  return (
    <div className="silk-ascent" aria-hidden="true">
      <div className="silk-ascent-bob">
        {/* The thread and the larva climb together (height and top share one timing curve), so
            the strand always ends exactly at the larva and never leaves the play region. */}
        <span className="silk-ascent-thread" />
        <div className="silk-ascent-larva-wrap">
          <span className="silk-ascent-aura" />
          <svg className="silk-ascent-larva" viewBox="0 0 40 72">
            <defs>
              <radialGradient id={bodyGrad} cx="0.38" cy="0.3" r="0.8">
                <stop offset="0%" stopColor="#fffdf7" />
                <stop offset="55%" stopColor="#efe6d6" />
                <stop offset="100%" stopColor="#b9ab95" />
              </radialGradient>
            </defs>
            <line x1="20" y1="0" x2="20" y2="14" stroke="#fff8e6" strokeWidth="1.6" />
            <ellipse
              cx="20"
              cy="38"
              rx="12.5"
              ry="25"
              fill={`url(#${bodyGrad})`}
              stroke="#d8f6ff"
              strokeWidth="2"
            />
            <path
              d="M9 27 Q20 31 31 27 M8 38 Q20 42 32 38 M9 49 Q20 53 31 49"
              fill="none"
              stroke="rgba(110, 92, 70, 0.5)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <ellipse cx="15" cy="24" rx="3" ry="6" fill="rgba(255,255,255,0.75)" />
          </svg>
        </div>
      </div>
    </div>
  );
};
