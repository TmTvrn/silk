import React from "react";
import { Skull } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useWeaverStore } from "./hudStore";
import { isWeaverBerserk } from "./hudSelectors";

export const BossBar: React.FC = () => {
  const { weaverHp, weaverMaxHp, weaverState } = useWeaverStore(
    useShallow((s) => ({
      weaverHp: s.weaverHp,
      weaverMaxHp: s.weaverMaxHp,
      weaverState: s.weaverState
    }))
  );

  const ratio = weaverMaxHp > 0 ? Math.max(0, Math.min(1, weaverHp / weaverMaxHp)) : 0;
  const isDead = weaverHp <= 0;
  const isBerserk = isWeaverBerserk(weaverHp, weaverMaxHp, weaverState);
  const width = `${(ratio * 100).toFixed(1)}%`;

  return (
    <div
      className={`silk-boss ${isBerserk ? "is-berserk" : ""} ${isDead ? "is-dead" : ""}`}
      aria-label={`The Weaver ${Math.ceil(ratio * 100)} percent`}
    >
      <div className="silk-boss-head">
        {isBerserk && <span className="silk-boss-tag">BERSERK</span>}
        {isDead && <span className="silk-boss-tag silk-boss-tag-dead">SLAIN</span>}
        <Skull size={12} className="silk-boss-skull" />
        <span className="silk-boss-name">THE WEAVER</span>
      </div>
      <div className="silk-boss-bar">
        <div className="silk-boss-ghost" style={{ width }} />
        <div className="silk-boss-fill" style={{ width }} />
        <div className="silk-boss-segments" />
        <div className="silk-boss-threshold" />
      </div>
    </div>
  );
};
