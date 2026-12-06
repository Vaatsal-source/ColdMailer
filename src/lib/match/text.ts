/**
 * The text that is embedded for each founder. One definition, shared by the seed script and
 * the ranking evaluation, so the two can never drift apart. Standalone (no imports) so plain
 * Node can run it.
 */
export function personToText(
  s: { name: string; sector: string; city: string; description: string; tags: string[] },
  f: { name: string; role: string; education?: string[]; pastCompanies?: string[] },
): string {
  return [
    `${f.name}, ${f.role} of ${s.name}, a ${s.sector} startup in ${s.city}.`,
    s.description,
    `Focus: ${s.tags.join(", ")}.`,
    f.education?.length ? `Studied at ${f.education.join(", ")}.` : "",
    f.pastCompanies?.length ? `Previously at ${f.pastCompanies.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
