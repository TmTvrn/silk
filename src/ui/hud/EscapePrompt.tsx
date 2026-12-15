import React from "react";
import { motion } from "framer-motion";
import type { EscapeDirection } from "./hudStore";

/**
 * Web-trap QTE. Mirrors PlayerStateUtils.updateWebStruggle: a struggle input only counts when
 * its direction differs from the last counted one, so the last key is shown as spent and the
 * opposite key is called out as the next press.
 */
const OPPOSITE: Record<Exclude<EscapeDirection, "">, Exclude<EscapeDirection, "">> = {
  LEFT: "RIGHT",
  RIGHT: "LEFT",
  UP: "DOWN",
  DOWN: "UP"
};

function nextEscapeDirection(last: EscapeDirection): Exclude<EscapeDirection, ""> {
  return last === "" ? "LEFT" : OPPOSITE[last];
}

interface EscapePromptProps {
  isBreaking: boolean;
  progress: number;
  required: number;
  lastDirection: EscapeDirection;
  flashDirection: string;
  useWasd: boolean;
}

const GLYPHS: Record<Exclude<EscapeDirection, "">, { arrow: string; wasd: string }> = {
  UP: { arrow: "▲", wasd: "W" },
  LEFT: { arrow: "◀", wasd: "A" },
  DOWN: { arrow: "▼", wasd: "S" },
  RIGHT: { arrow: "▶", wasd: "D" }
};

export const EscapePrompt: React.FC<EscapePromptProps> = ({
  isBreaking,
  progress,
  required,
  lastDirection,
  flashDirection,
  useWasd
}) => {
  const next = nextEscapeDirection(lastDirection);
  const pipCount = Math.max(1, Math.min(14, required));
  const filled = isBreaking ? pipCount : Math.max(0, Math.min(pipCount, progress));

  const renderKey = (dir: Exclude<EscapeDirection, "">) => {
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

  const nextGlyph = useWasd ? GLYPHS[next].wasd : GLYPHS[next].arrow;

  return (
    <motion.div
      className={`silk-qte ${isBreaking ? "silk-qte-freed" : ""}`}
      initial={{ opacity: 0, y: 14, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 420, damping: 26 }}
    >
      <div className="silk-qte-title">{isBreaking ? "BROKEN FREE!" : "BREAK FREE!"}</div>
      <div className="silk-qte-pad">
        <div className="silk-qte-row">{renderKey("UP")}</div>
        <div className="silk-qte-row">
          {renderKey("LEFT")}
          {renderKey("DOWN")}
          {renderKey("RIGHT")}
        </div>
      </div>
      <div className="silk-qte-pips" aria-label={`Escape progress ${filled} of ${pipCount}`}>
        {Array.from({ length: pipCount }, (_, i) => (
          <i key={i} className={i < filled ? "is-on" : ""} />
        ))}
      </div>
      <div className="silk-qte-instruction">
        {isBreaking ? (
          "WEB TORN · SWING ON"
        ) : (
          <>
            PRESS <b>{nextGlyph}</b> · ALTERNATE DIRECTIONS
          </>
        )}
      </div>
    </motion.div>
  );
};
