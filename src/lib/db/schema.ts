import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * `userId` columns hold the Neon Auth user id (neon_auth.user.id). Auth lives in
 * its own schema, so we store the id as plain text rather than a foreign key.
 */

export const emailStatus = pgEnum("email_status", ["verified", "likely", "unverified", "invalid"]);
export const outreachStatus = pgEnum("outreach_status", [
  "drafted",
  "queued",
  "sending",
  "sent",
  "opened",
  "replied",
  "bounced",
  "failed",
]);

/** What we extracted from the user's CV / answers. Embedding is a MiniLM vector. */
export const profiles = pgTable("profiles", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text().notNull().unique(),
  /** Name used to sign drafts. Falls back to the account name when empty. */
  displayName: text(),
  rawText: text(),
  facts: jsonb().$type<ProfileFacts>().notNull().default({ education: [], companies: [], skills: [], interests: [] }),
  embedding: jsonb().$type<number[]>(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const startups = pgTable("startups", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  website: text(),
  domain: text(),
  sector: text(),
  city: text(),
  stage: text(),
  description: text(),
  whyWorkHere: text(),
  tags: text().array().notNull().default([]),
  source: text(),
  // Domain-level mail readiness. Individual addresses are never stored.
  mxOk: boolean(),
  mxHosts: text().array().notNull().default([]),
  mxCheckedAt: timestamp({ withTimezone: true }),
});

export const people = pgTable(
  "people",
  {
    id: uuid().primaryKey().defaultRandom(),
    startupId: uuid()
      .notNull()
      .references(() => startups.id, { onDelete: "cascade" }),
    name: text().notNull(),
    role: text().notNull(),
    bio: text(),
    education: text().array().notNull().default([]),
    pastCompanies: text().array().notNull().default([]),
    skills: text().array().notNull().default([]),
    interests: text().array().notNull().default([]),
    sourceUrl: text(),
    /** Where each education / past-employer fact comes from: { fact: { sources, verifiedAt } }. */
    provenance: jsonb().$type<Record<string, { sources: string[]; verifiedAt: string }>>().notNull().default({}),
    email: text(),
    emailStatus: emailStatus().notNull().default("unverified"),
    emailConfidence: integer().notNull().default(0),
    embedding: jsonb().$type<number[]>(),
  },
  (t) => [index("people_startup_idx").on(t.startupId)],
);

export const matches = pgTable(
  "matches",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text().notNull(),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    score: integer().notNull(),
    reasons: jsonb().$type<MatchReason[]>().notNull().default([]),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("matches_user_person").on(t.userId, t.personId), index("matches_user_score_idx").on(t.userId, t.score)],
);

export const emails = pgTable(
  "emails",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text().notNull(),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    template: text().notNull(),
    subject: text().notNull(),
    body: text().notNull(),
    factsUsed: jsonb().$type<string[]>().notNull().default([]),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("emails_user_person").on(t.userId, t.personId)],
);

/** One row per outreach attempt; doubles as the send queue. */
export const outreach = pgTable(
  "outreach",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text().notNull(),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    emailId: uuid().references(() => emails.id, { onDelete: "set null" }),
    status: outreachStatus().notNull().default("drafted"),
    note: text(),
    attempts: integer().notNull().default(0),
    /** "gmail" or "ethereal" (a preview inbox that delivers nothing). */
    transport: text(),
    previewUrl: text(),
    scheduledAt: timestamp({ withTimezone: true }),
    sentAt: timestamp({ withTimezone: true }),
    /** When to follow up. Empty means "use the suggestion" (a few days after sending). */
    followUpAt: timestamp({ withTimezone: true }),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("outreach_queue_idx").on(t.status, t.scheduledAt), index("outreach_user_idx").on(t.userId)],
);

/** Calls and interviews the user adds by hand, optionally tied to a founder. */
export const appointments = pgTable(
  "appointments",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text().notNull(),
    personId: uuid().references(() => people.id, { onDelete: "set null" }),
    title: text().notNull(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    durationMin: integer().notNull().default(30),
    location: text(),
    notes: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("appointments_user_idx").on(t.userId, t.startsAt)],
);

/** Fixed-window request counters for rate limiting. Postgres, because serverless has no shared memory. */
export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  windowStart: timestamp({ withTimezone: true }).notNull().defaultNow(),
  count: integer().notNull().default(0),
});

/** One connected Gmail account per user. The refresh token is stored encrypted (AES-256-GCM). */
export const gmailConnections = pgTable("gmail_connections", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text().notNull().unique(),
  gmailAddress: text().notNull(),
  refreshTokenEnc: text().notNull(),
  scope: text().notNull(),
  connectedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export type ProfileFacts = {
  education: string[];
  companies: string[];
  skills: string[];
  interests: string[];
};

export type MatchReason = {
  label: string;
  kind: "school" | "company" | "skill" | "interest";
};
