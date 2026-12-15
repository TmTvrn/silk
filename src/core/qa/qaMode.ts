/**
 * QA mode gate.
 *
 * Enabled with `?qa=1` in the URL. QA mode is for deterministic headless capture:
 *   - Math.random is replaced by a seeded PRNG (`?seed=N`, default 1337)
 *   - console errors / page errors are captured for telemetry
 *   - blocking UX waits (e.g. the software-renderer notice) are skipped
 *
 * Normal players never hit any of this: without the query flag every helper is a no-op.
 */

export interface QaErrorLog {
  consoleErrors: string[];
  consoleWarnings: string[];
  pageErrors: string[];
}

let qaEnabled: boolean | null = null;
const errorLog: QaErrorLog = { consoleErrors: [], consoleWarnings: [], pageErrors: [] };

export function isQaMode(): boolean {
  if (qaEnabled !== null) return qaEnabled;
  if (typeof window === "undefined") {
    qaEnabled = false;
    return qaEnabled;
  }
  const params = new URLSearchParams(window.location.search);
  qaEnabled = params.get("qa") === "1";
  return qaEnabled;
}

export function getQaErrorLog(): QaErrorLog {
  return errorLog;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let seededRandom: (() => number) | null = null;

/** Re-seeds the deterministic PRNG (QA mode only). */
export function reseedQaRandom(seed: number): void {
  if (!isQaMode()) return;
  seededRandom = mulberry32(seed);
}

function stringify(args: unknown[]): string {
  return args
    .map((a) => {
      if (a instanceof Error) return `${a.name}: ${a.message}`;
      if (typeof a === "string") return a;
      try {
        return JSON.stringify(a);
      } catch {
        return String(a);
      }
    })
    .join(" ")
    .slice(0, 500);
}

/** Must run before the app boots. Safe to call more than once. */
export function installQaMode(): void {
  if (!isQaMode()) return;
  const w = window as unknown as { __silkQaInstalled?: boolean };
  if (w.__silkQaInstalled) return;
  w.__silkQaInstalled = true;

  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get("seed") ?? "1337");
  seededRandom = mulberry32(Number.isFinite(seed) ? seed : 1337);
  Math.random = () => (seededRandom ? seededRandom() : 0.5);

  const originalError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    errorLog.consoleErrors.push(stringify(args));
    originalError(...args);
  };
  const originalWarn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    errorLog.consoleWarnings.push(stringify(args));
    originalWarn(...args);
  };
  window.addEventListener("error", (e) => {
    errorLog.pageErrors.push(e.message || String(e.error));
  });
  window.addEventListener("unhandledrejection", (e) => {
    errorLog.pageErrors.push("unhandledrejection: " + stringify([e.reason]));
  });
}
