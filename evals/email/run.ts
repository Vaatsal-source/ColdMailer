/**
 * Email-pattern accuracy on addresses YOU hold. Nothing is probed or sent.
 *
 *   npm run eval:emails -- contacts.csv     columns: name,address  (e.g. from your own address book)
 *   npm run eval:emails -- --demo           a small FICTIONAL file, to see what the output looks like
 *
 * Keep your CSV out of the repository (it is git-ignored if named *.local.csv).
 */
import { readFileSync } from "node:fs";
import { evaluate, parseCsv, type Row } from "./evaluate.ts";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));

const DEMO: Row[] = [
  { name: "Ada Example", address: "ada.example@acme.test" },
  { name: "Ben Sample", address: "ben.sample@acme.test" },
  { name: "Cara Placeholder", address: "cara.placeholder@acme.test" },
  { name: "Dev Mock", address: "dev@beta.test" },
  { name: "Eve Fiction", address: "eve@beta.test" },
  { name: "Finn Fake", address: "ffake@gamma.test" },
];

if (!file && !args.includes("--demo")) {
  console.error("Usage: npm run eval:emails -- contacts.csv   (or --demo)");
  process.exit(2);
}
const rows = file ? parseCsv(readFileSync(file, "utf8")) : DEMO;
const r = evaluate(rows);
const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

console.log(`\nEmail patterns on ${r.rows} addresses${file ? "" : "  (FICTIONAL demo data: not a measurement)"}\n`);
console.log(`explained by one of the seven patterns: ${r.rows - r.unmatched} of ${r.rows}  (${r.unmatched} unmatched: nicknames, initials, aliases)`);
console.log(`pattern mix: ${Object.entries(r.byPattern).map(([p, n]) => `${p} ${n}`).join(", ") || "none"}`);
console.log(`default order, true pattern ranked first: ${pct(r.defaultTop1)},  in the top 3: ${pct(r.defaultTop3)}`);
console.log(`learned from a colleague at the same domain (leave one out): ${pct(r.learned.top1)} over ${r.learned.tested} people\n`);
if (r.rows < 30) console.log("Note: with fewer than about 30 addresses these rates are very rough.\n");
