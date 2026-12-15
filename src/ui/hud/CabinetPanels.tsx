import React from "react";
import { useShallow } from "zustand/react/shallow";
import { useOverlayStore, usePlayerStore, useWeaverStore } from "./hudStore";
import { isWeaverBerserk } from "./hudSelectors";
import { SilkWordmark } from "./TitleScreen";
import { SourceLinks } from "./SourceLinks";

/**
 * Desktop-only flanking panels that frame the portrait cabinet (hidden by CSS below ~1000px
 * wide). Left: the SILK mark, a line of lore and a live run log. Right: controls and the
 * tension-stage key. Both hang from silk threads and share the cabinet's terminal styling.
 */

const MAX_HP = 5;
const LINE_LEDS = 3;

function RunLog() {
  const { playerHp, lineStrikes, lineSnapped } = usePlayerStore(
    useShallow((s) => ({ playerHp: s.playerHp, lineStrikes: s.lineStrikes, lineSnapped: s.lineSnapped }))
  );
  const lineIntact = lineSnapped ? 0 : Math.max(0, LINE_LEDS - lineStrikes);
  const { weaverHp, weaverMaxHp, weaverState } = useWeaverStore(
    useShallow((s) => ({ weaverHp: s.weaverHp, weaverMaxHp: s.weaverMaxHp, weaverState: s.weaverState }))
  );
  const { altitude, wins, losses, awaitingGesture } = useOverlayStore(
    useShallow((s) => ({
      altitude: s.altitude,
      wins: s.wins,
      losses: s.losses,
      awaitingGesture: s.awaitingGesture
    }))
  );

  const ratio = weaverMaxHp > 0 ? Math.max(0, Math.min(1, weaverHp / weaverMaxHp)) : 0;
  const dead = weaverHp <= 0;
  const berserk = isWeaverBerserk(weaverHp, weaverMaxHp, weaverState);
  const phase = awaitingGesture
    ? { label: "DORMANT", tone: "is-idle" }
    : dead
      ? { label: "SLAIN", tone: "is-slain" }
      : berserk
        ? { label: "BERSERK", tone: "is-berserk" }
        : playerHp <= 0
          ? { label: "LINE CUT", tone: "is-berserk" }
          : { label: "STALKING", tone: "is-idle" };

  return (
    <section className="silk-side-card">
      <header className="silk-side-card-head">
        <i className="silk-side-led" />
        RUN LOG
      </header>
      <div className="silk-side-row">
        <span className="silk-side-key">ALTITUDE</span>
        <span className="silk-side-val silk-side-alt">
          {String(Math.min(9999, altitude)).padStart(4, "0")}
          <small>M</small>
        </span>
      </div>
      <div className="silk-side-row">
        <span className="silk-side-key">LARVA</span>
        <span className="silk-side-leds">
          {Array.from({ length: MAX_HP }, (_, i) => (
            <i
              key={i}
              className={i < playerHp ? (playerHp === 1 ? "is-crit" : "is-on") : playerHp <= 0 ? "is-dead" : ""}
            />
          ))}
        </span>
      </div>
      <div className="silk-side-row">
        <span className="silk-side-key">LINE</span>
        <span className="silk-side-leds">
          {Array.from({ length: LINE_LEDS }, (_, i) => (
            <i key={i} className={i < lineIntact ? "is-on" : lineSnapped ? "is-dead" : "is-crit"} />
          ))}
        </span>
      </div>
      <div className="silk-side-row">
        <span className="silk-side-key">WEAVER</span>
        <span className={`silk-side-boss ${berserk ? "is-berserk" : ""}`}>
          <span className="silk-side-boss-bar">
            <i style={{ width: `${(ratio * 100).toFixed(1)}%` }} />
          </span>
          <b>{Math.ceil(ratio * 100)}%</b>
        </span>
      </div>
      <div className="silk-side-row">
        <span className="silk-side-key">PHASE</span>
        <span className={`silk-side-val silk-side-phase ${phase.tone}`}>{phase.label}</span>
      </div>
      <div className="silk-side-row">
        <span className="silk-side-key">RECORD</span>
        <span className="silk-side-val">
          <em className="is-win">{wins}W</em>
          <em className="is-loss">{losses}L</em>
        </span>
      </div>
    </section>
  );
}

export const CabinetPanelLeft: React.FC = () => {
  // Project links sit under the run log on the title gate only: never during play or on an
  // end screen.
  const onTitle = useOverlayStore((s) => s.awaitingGesture || s.bootStatus !== "READY");
  return (
    <aside className="silk-side silk-side-left">
      <span className="silk-side-thread" aria-hidden="true" />
      <div className="silk-side-brand" aria-hidden="true">
        <SilkWordmark />
      </div>
      <p className="silk-side-lore" aria-hidden="true">
        You are tethered to the thing trying to kill you.
        <b>TENSION IS YOUR ONLY WEAPON.</b>
      </p>
      <div aria-hidden="true">
        <RunLog />
      </div>
      {onTitle && <SourceLinks variant="side" />}
    </aside>
  );
};

const CONTROLS: ReadonlyArray<[string, string]> = [
  ["◀ ▶", "CLING TO A WALL"],
  ["HOLD", "STRETCH THE LINE"],
  ["RELEASE", "FLING"],
  ["▲", "REEL IN"],
  ["P", "PAUSE"]
];

const STAGES: ReadonlyArray<[string, string, string]> = [
  ["is-slack", "SLACK", "SWING FREE"],
  ["is-taut", "TAUT", "BUILDING"],
  ["is-over", "OVERLOAD", "DRAWS BLOOD"]
];

export const CabinetPanelRight: React.FC = () => (
  <aside className="silk-side silk-side-right" aria-hidden="true">
    <span className="silk-side-thread" />
    <section className="silk-side-card">
      <header className="silk-side-card-head">
        <i className="silk-side-led is-amber" />
        CONTROLS
      </header>
      {CONTROLS.map(([key, action]) => (
        <div className="silk-side-row" key={action}>
          <span className="silk-side-cap">{key}</span>
          <span className="silk-side-action">{action}</span>
        </div>
      ))}
    </section>
    <section className="silk-side-card">
      <header className="silk-side-card-head">
        <i className="silk-side-led is-red" />
        TENSION
      </header>
      {STAGES.map(([tone, name, note]) => (
        <div className="silk-side-row" key={name}>
          <span className={`silk-side-stage ${tone}`}>
            <i />
            {name}
          </span>
          <span className="silk-side-action">{note}</span>
        </div>
      ))}
    </section>
    <p className="silk-side-lore">
      Slack and taut flings glance off its chitin.
      <b className="is-red">BELOW HALF, IT GOES BERSERK.</b>
    </p>
  </aside>
);
