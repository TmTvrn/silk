/**
 * The parts of the game that move the Weaver, for the 3D puppet to borrow.
 * Nothing here is a copy: rebuild moves/game.js after changing how she moves (see README.md).
 */
export { Sim } from "../../../src/sim/sim.ts";
export { FLOORS } from "../../../src/sim/floors.ts";
export { SHAFT, WEAVER } from "../../../src/sim/tuning.ts";
export { startHaul } from "../../../src/sim/larva/hauled.ts";
export { createLarva } from "../../../src/sim/larva/larva.ts";
export { setWeaverMode } from "../../../src/sim/weaver/state.ts";
export { stepWeaver } from "../../../src/sim/weaver/weaver.ts";
export { startReel, windUp } from "../../../src/sim/weaver/attacks.ts";
export { WeaverRig } from "../../../src/render/weaver/weaverRig.ts";
export { gapeOf } from "../../../src/render/weaver/head.ts";
export { MANNERS, washes } from "../../../src/render/weaver/manners.ts";
