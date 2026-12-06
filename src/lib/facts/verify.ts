/**
 * Checks a stated fact against the text of a page that is supposed to support it.
 * Deliberately simple and conservative: a page "confirms" a fact when it mentions the founder
 * and the distinctive word(s) of the claim. Pure, so it is unit-tested without the network.
 */

/** The words a page must contain to support a fact ("IIT Roorkee" -> "roorkee", "Google Pay" -> "google"). */
export function claimTerms(fact: string): string[] {
  const v = fact.trim();
  if (/^IIT\s+/i.test(v)) return [v.replace(/^IIT\s+/i, "").toLowerCase()];
  if (/^BITS\b/i.test(v)) return ["pilani"];
  if (/^NIT\s+/i.test(v)) return [v.replace(/^NIT\s+/i, "").toLowerCase()];
  return [v.split(/\s+/)[0].toLowerCase()]; // a company: its first word ("Citrus Pay" -> "citrus")
}

const strip = (html: string) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();

export type PageCheck = "confirmed" | "claim-not-found" | "founder-not-found";

/** Does this page (HTML or text) support `fact` about `founder`? */
export function checkPage(page: string, founder: string, fact: string): PageCheck {
  const text = strip(page);
  const surname = founder.trim().split(/\s+/).pop()!.toLowerCase();
  if (!text.includes(surname)) return "founder-not-found";
  return claimTerms(fact).every((t) => text.includes(t)) ? "confirmed" : "claim-not-found";
}

/** "https://www.example.com/path" -> "example.com" */
export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
