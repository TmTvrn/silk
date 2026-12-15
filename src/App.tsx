import { useEffect, useRef } from "react";
import { bootstrapApplication, BootstrapSupersededError } from "./app/bootstrap";
import { isQaMode } from "./core/qa/qaMode";
import { HudOverlay } from "./ui/hud/HudOverlay";
import { ErrorBoundary } from "./ui/hud/ErrorBoundary";
import { Engine } from "./core/engine/Engine";
import { Cursor } from "./ui/cursor/Cursor";
import { useOverlayStore } from "./ui/hud/hudStore";
import { GameEvent } from "./core/events/GameEvents";
import "./App.css";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const awaitingGesture = useOverlayStore((state) => state.awaitingGesture);
  const overlayVisible = useOverlayStore((state) => state.overlayVisible);
  const isPaused = useOverlayStore((state) => state.isPaused);
  const bootStatus = useOverlayStore((state) => state.bootStatus);

  // Title keeps the shaft dimly visible; end screens keep the world recognisable behind a tint.
  const onTitle = awaitingGesture || bootStatus !== "READY";
  const canvasClass = onTitle
    ? "canvas-dim-title"
    : overlayVisible
      ? "canvas-dim-end"
      : isPaused
        ? "canvas-dim-pause"
        : "";

  useEffect(() => {
    const handleFocus = () => {
      if (canvasRef.current) {
        canvasRef.current.focus();
      }
    };
    window.addEventListener("pointerdown", handleFocus, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleFocus);
    };
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;

    let cancelled = false;
    let engineInstance: Engine | null = null;

    bootstrapApplication(canvasRef.current)
      .then((engine) => {
        if (cancelled) {
          engine.stop();
          return;
        }
        engineInstance = engine;

        const unsubscribe = engine.eventBroker.subscribe(
          GameEvent.GAME_BOOT_PROGRESS,
          (payload) => {
            if (payload.status === "READY") {
              unsubscribe();
              useOverlayStore.getState().setAwaitingGesture(true);
            }
          }
        );

        if (isQaMode()) {
          void import("./core/qa/QaBridge").then(({ installQaBridge }) => {
            if (!cancelled && engineInstance) installQaBridge(engineInstance);
          });
        }

        void engineInstance.start();
      })
      .catch((error) => {
        // StrictMode double-mount: the first bootstrap is intentionally superseded.
        if (error instanceof BootstrapSupersededError) return;
        console.error("Failed to initialize game:", error);
      });

    return () => {
      cancelled = true;
      if (engineInstance) {
        engineInstance.stop();
        if (engineInstance._bootProgressUnsubscribe) {
          engineInstance._bootProgressUnsubscribe();
        }
      }
    };
  }, []);

  return (
    <div className="app-wrapper">
      <div className="cabinet-outer">
        <div className="viewport-container">
          <canvas
            ref={canvasRef}
            className={canvasClass}
            style={{ width: "100%", height: "100%", touchAction: "none" }}
          />
          <div className="vignette-overlay" />
          <ErrorBoundary>
            <HudOverlay />
          </ErrorBoundary>
        </div>
        <aside className="cabinet-legend" aria-hidden="true">
          <span className="cabinet-legend-mark">SILK</span>
          <span className="cabinet-legend-row">
            <b>◀ ▶</b> CLING
          </span>
          <span className="cabinet-legend-row">
            <b>HOLD</b> STRETCH
          </span>
          <span className="cabinet-legend-row">
            <b>RELEASE</b> FLING
          </span>
          <span className="cabinet-legend-row">
            <b>▲</b> REEL IN
          </span>
          <span className="cabinet-legend-row">
            <b>P</b> PAUSE
          </span>
        </aside>
      </div>
      <Cursor />
    </div>
  );
}