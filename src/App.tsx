import { useEffect, useRef } from "react";
import { bootstrapApplication, BootstrapSupersededError } from "./app/bootstrap";
import { isQaMode } from "./core/qa/qaMode";
import { HudOverlay } from "./ui/hud/HudOverlay";
import { ErrorBoundary } from "./ui/hud/ErrorBoundary";
import { Engine } from "./core/engine/Engine";
import { Cursor } from "./ui/cursor/Cursor";
import { useOverlayStore } from "./ui/hud/hudStore";
import { CabinetPanelLeft, CabinetPanelRight } from "./ui/hud/CabinetPanels";
import { GameEvent } from "./core/events/GameEvents";
import "./App.css";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playfieldRef = useRef<HTMLDivElement | null>(null);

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

  // The canvas lives only in the play region between the header and footer bars (full-bleed
  // on the title). Babylon resizes on window "resize", so forward any container-size change
  // (title -> match, cabinet reflow) as one. Engine.resize is a no-op when nothing changed.
  useEffect(() => {
    const playfield = playfieldRef.current;
    if (!playfield || typeof ResizeObserver === "undefined") return;
    let lastW = -1;
    let lastH = -1;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[entries.length - 1]?.contentRect;
      if (!rect) return;
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w === lastW && h === lastH) return;
      const first = lastW < 0;
      lastW = w;
      lastH = h;
      if (!first) window.dispatchEvent(new Event("resize"));
    });
    observer.observe(playfield);
    return () => observer.disconnect();
  }, []);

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
      <CabinetPanelLeft />
      <div className="cabinet-outer">
        <div className={`viewport-container ${onTitle ? "is-title" : "is-framed"}`}>
          <div className="playfield" ref={playfieldRef}>
            <canvas
              ref={canvasRef}
              className={canvasClass}
              style={{ width: "100%", height: "100%", touchAction: "none" }}
            />
            <div className="vignette-overlay" />
          </div>
          <ErrorBoundary>
            <HudOverlay />
          </ErrorBoundary>
        </div>
      </div>
      <CabinetPanelRight />
      <Cursor />
    </div>
  );
}