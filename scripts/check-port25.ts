/** Is outbound port 25 open from here? Reads the greeting banner only; sends nothing. */
import { portReachable } from "../src/lib/email/find.ts";

for (const host of ["aspmx.l.google.com", "smtp.google.com", "mx1.hotmail.com"]) {
  const r = await portReachable(host, 25, 5000);
  console.log(`${host.padEnd(22)} port 25: ${r.open ? "OPEN  " : "BLOCKED"} (${r.ms} ms) ${r.banner ?? ""}`);
}
for (const port of [587, 465]) {
  const r = await portReachable("smtp.gmail.com", port, 5000);
  console.log(`smtp.gmail.com         port ${port}: ${r.open ? "OPEN" : "BLOCKED"} (${r.ms} ms)`);
}
