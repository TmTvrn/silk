/**
 * Fetches the design kit, or brings it up to date: node scripts/refresh_design_kit.js
 * It is a checkout of its own in kits/design-kit, which this repository ignores.
 * Nothing in it is ever deleted, reset or stashed: anything unexpected is reported and left alone.
 * Exits with 1 if the kit is missing or could not be confirmed as current.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const REPO = "https://github.com/stevencasteel/design-kit.git";
const KIT = "kits/design-kit";
const root = path.resolve(import.meta.dirname, "..");
const kit = path.join(root, KIT);

/** Without what a git hook would leave behind, which would point these at the wrong repository. */
const env = Object.fromEntries(Object.entries({ ...process.env, GIT_TERMINAL_PROMPT: "0" }).filter(([k]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|PREFIX|COMMON_DIR)$/.test(k)));
const git = (...args) => {
  const r = spawnSync("git", args, { cwd: root, env, encoding: "utf8", timeout: 60_000 });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), why: (r.stderr || r.error?.message || "").trim() };
};
const inKit = (...args) => git("-C", KIT, ...args);
const revision = () => inKit("log", "-1", "--format=%h %cs %s").out;
const stop = (said) => {
  console.error(`Design kit: ${said}`);
  process.exit(1);
};
const stat = (p) => fs.lstatSync(p, { throwIfNoEntry: false });

/** What is wrong with the copy that is there, or nothing. */
function unexpected() {
  if (!stat(kit).isDirectory() || !stat(path.join(kit, ".git"))?.isDirectory()) return "is not a separate checkout";
  if (fs.realpathSync(inKit("rev-parse", "--show-toplevel").out || root) !== fs.realpathSync(kit)) return "is not a separate checkout";
  // As it is written down, before any rewriting of addresses on this machine.
  const from = inKit("config", "--get", "remote.origin.url").out;
  if (!/^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)stevencasteel\/design-kit(\.git)?\/?$/i.test(from)) return "comes from another repository";
  const branch = inKit("symbolic-ref", "--short", "HEAD").out;
  if (branch !== "main") return `is on ${branch || "no branch"}, not main`;
  const status = inKit("status", "--porcelain");
  if (!status.ok || status.out) return "has local changes";
  return "";
}

if ([path.dirname(kit), kit].some((p) => stat(p)?.isSymbolicLink())) stop(`${KIT} is reached through a symbolic link. Left alone.`);
if (!stat(kit)) {
  const made = git("clone", "--branch", "main", "--single-branch", REPO, KIT);
  if (!made.ok) stop(`unavailable, it could not be cloned. Carry on without it.\n${made.why}`);
  console.log(`Design kit: installed at ${revision()}`);
} else {
  const wrong = unexpected();
  if (wrong) stop(`${KIT} ${wrong}. Left alone.`);
  const fetched = inKit("fetch", "origin", "main");
  if (!fetched.ok) stop(`could not be reached, so it may be out of date. Use the copy here, ${revision()}\n${fetched.why}`);
  if (!inKit("merge-base", "--is-ancestor", "HEAD", "FETCH_HEAD").ok) stop(`has commits of its own or a different history. Left alone at ${revision()}`);
  const merged = inKit("merge", "--ff-only", "FETCH_HEAD");
  if (!merged.ok) stop(`could not be moved forward. Left at ${revision()}\n${merged.why}`);
  console.log(`Design kit: current at ${revision()}`);
}
