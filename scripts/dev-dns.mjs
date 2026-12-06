/**
 * `npm run dev:dns` — starts the dev server with the DNS fallback preloaded, for
 * networks whose resolver can't look up *.neon.tech (see scripts/dev-dns.cjs).
 * Uses NODE_OPTIONS so Next's worker processes inherit it too.
 */
import { spawn } from "node:child_process";

const preload = "--require ./scripts/dev-dns.cjs";
const env = { ...process.env, NODE_OPTIONS: [process.env.NODE_OPTIONS, preload].filter(Boolean).join(" ") };

const child = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)], { stdio: "inherit", env });
child.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
