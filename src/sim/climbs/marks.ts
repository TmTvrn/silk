/**
 * The climbs, drawn as they look in the game, top row reached last. One row is 3
 * units of shaft, one column 2 units of its width. They run once.
 *
 *   #  a broken beam wrapped in spikes. Leave a gap of at least three columns.
 *   =  the same on a runner, sliding from wall to wall. Only its length matters.
 *   <  a thorn crawling down the left wall        >  down the right wall
 *   o  one of her brood on its thread
 *   *  a lantern   [  armoured on its left   ]  armoured on its right
 *   (  a smear of slime on the left wall          )  on the right wall
 *   }  a shuttle, shot from the left wall     {  from the right. It crosses at the
 *      height you hang at as its row gets there, whatever else is on the row:
 *      leave somewhere to roll up to, or a wall to be under it on.
 *   @  someone she has wrapped up. Touch to free.
 *
 * Those who are staying (sim/guests/):
 *   s  a silverfish      e  the Shears        B  the Bellhop     f  the Lodger
 *   M  the Maitre d'     S  the Snail         L  the Long Guest  g  a Grabber
 *   l  the Long Guest when he has lost a slipper, and goes back and forth
 *   z  a sleeper         v  an early riser
 * And what is in their rooms:
 *   H  a gate            w  a sheet           W  cloth on the loom
 *   K  a kettle          A  a chandelier      U  cradles
 *   N  a letter of the sign, on its wall      ~  a draught, from its own side
 *   x  no wall here, on that side
 *
 * Each climb has one idea, written above it. Everything on it says it again.
 */
export interface Ascent {
  map: readonly string[];
  /** Everyone wrapped up on it, from the bottom up. Their numbers are on players' disks: a sibling keeps theirs, wherever they are moved to. */
  who: readonly number[];
  /** Speed of what comes up after you, 0 for nothing. Faster than she hauls: hanging about is not an option. */
  liftSpeed: number;
  /** Your own line has no strength here. */
  slack?: boolean;
  /** The building has no right wall here. */
  open?: boolean;
  /** Lights out: she is listening. */
  hush?: boolean;
}
