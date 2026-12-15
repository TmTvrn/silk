import React, { useCallback } from "react";
import { Download, Trash2 } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useOverlayStore } from "./hudStore";
import { useCursorStore } from "../cursor/useCursorStore";
import { GameEvent } from "../../core/events/GameEvents";

/**
 * Out-of-fiction utilities: the project's source (GitHub / plain-text download) and the
 * session win/loss record reset. They live on the title gate only (a quiet footer row in the
 * cabinet, or the desktop side panel), never on an end screen, which carries in-world actions.
 */
const GITHUB_URL = "https://github.com/stevencasteel/silk";

function GithubIcon({ size }: { size: number }) {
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
      aria-hidden="true"
    >
      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
    </svg>
  );
}

export const SourceLinks: React.FC<{ variant: "title" | "side" }> = ({ variant }) => {
  const { wins, losses, publishEvent } = useOverlayStore(
    useShallow((s) => ({ wins: s.wins, losses: s.losses, publishEvent: s.publishEvent }))
  );

  const handleGithub = useCallback(() => {
    window.open(GITHUB_URL, "_blank", "noopener");
  }, []);

  const handleDownloadSource = useCallback(() => {
    publishEvent(GameEvent.UI_SFX_CONFIRM, undefined);
    const link = document.createElement("a");
    link.href = "./silk_source_code.txt";
    link.download = "silk_source_code.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [publishEvent]);

  const handleClearStats = useCallback(() => {
    publishEvent(GameEvent.UI_SFX_TICK, undefined);
    window.dispatchEvent(new CustomEvent("silk-clear-stats"));
  }, [publishEvent]);

  const hover = () => useCursorStore.getState().setCursorType("button");
  const unhover = () => useCursorStore.getState().setCursorType("default");
  const iconSize = variant === "side" ? 12 : 11;

  return (
    <nav className={`silk-links silk-links-${variant}`} aria-label="Project links">
      {variant === "title" && (
        <div className="silk-links-record" aria-label={`Record ${wins} wins ${losses} losses`}>
          <span className="silk-links-record-label">RECORD</span>
          <b className="is-win">{wins}W</b>
          <i>·</i>
          <b className="is-loss">{losses}L</b>
        </div>
      )}
      <div className="silk-links-row">
        <button
          type="button"
          className="silk-link"
          onClick={handleGithub}
          onMouseEnter={hover}
          onMouseLeave={unhover}
          title="Source on GitHub"
        >
          <GithubIcon size={iconSize} />
          <span>GITHUB</span>
        </button>
        <button
          type="button"
          className="silk-link"
          onClick={handleDownloadSource}
          onMouseEnter={hover}
          onMouseLeave={unhover}
          title="Download the source as .txt"
        >
          <Download size={iconSize} strokeWidth={2.5} aria-hidden="true" />
          <span>.TXT</span>
        </button>
        <button
          type="button"
          className="silk-link"
          onClick={handleClearStats}
          onMouseEnter={hover}
          onMouseLeave={unhover}
          title="Clear the win/loss record"
        >
          <Trash2 size={iconSize} strokeWidth={2.5} aria-hidden="true" />
          <span>CLEAR</span>
        </button>
      </div>
    </nav>
  );
};
