/** Work that is done a little at a time: every yield is a place to stop for this frame. */
export type Job<T> = Generator<undefined, T>;

/** Runs a job to its end, now. */
export function runJob<T>(job: Job<T>): T {
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}
