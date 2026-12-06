/**
 * Server-Timing support: measure named steps in a request handler and report them in the
 * `Server-Timing` response header, which browsers show in DevTools and scripts can read. It
 * only exposes step names and durations, so it is safe to leave on.
 */

export type Timer = {
  /** Run `fn`, record how long it took under `name`, and return its result. */
  time<T>(name: string, fn: () => Promise<T> | T): Promise<T>;
  /** The header value, e.g. `session;dur=12.3, db;dur=48.0`. */
  header(): string;
  /** Add the header to a response and return it. */
  stamp<R extends Response>(res: R): R;
};

export function createTimer(now: () => number = () => performance.now()): Timer {
  const entries: [string, number][] = [];
  return {
    async time(name, fn) {
      const start = now();
      try {
        return await fn();
      } finally {
        entries.push([name, now() - start]);
      }
    },
    header() {
      // Header tokens allow only a limited character set.
      return entries.map(([name, ms]) => `${name.replace(/[^A-Za-z0-9_-]/g, "_")};dur=${ms.toFixed(1)}`).join(", ");
    },
    stamp(res) {
      const value = this.header();
      if (value) res.headers.set("Server-Timing", value);
      return res;
    },
  };
}
