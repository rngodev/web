export type PostType = "release-notes" | "takeoff";

export interface Release {
  repo: "rngo" | "agent";
  version: string;
}

export interface PostMeta {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  type: PostType;
  releases: Release[];
}

export const posts: PostMeta[] = [
  {
    slug: "normalize-normalized-dbs",
    title: "Normalize Normalized DBs",
    excerpt: "A normalized log, eval output that's easier to read, and rates that can change.",
    date: "2026-12-30",
    type: "release-notes",
    releases: [
      { repo: "rngo", version: "0.46.0" },
      { repo: "agent", version: "0.11.0" },
    ],
  },
  {
    slug: "audit-trail",
    title: "Audit Trail",
    excerpt: "Get an eval's results into CI, pick a new seed, and combine scenarios.",
    date: "2026-12-29",
    type: "release-notes",
    releases: [
      { repo: "rngo", version: "0.45.0" },
      { repo: "agent", version: "0.10.0" },
    ],
  },
  {
    slug: "merge-ahead",
    title: "Merge Ahead",
    excerpt:
      "Share fields across effects, pass generated text to commands safely, and catch slow pages.",
    date: "2026-12-28",
    type: "release-notes",
    releases: [
      { repo: "rngo", version: "0.44.0" },
      { repo: "agent", version: "0.9.0" },
    ],
  },
  {
    slug: "channel-hooks",
    title: "Hooked",
    excerpt: "Set up and tear down what an eval needs, right in the spec.",
    date: "2026-12-24",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.43.0" }],
  },
  {
    slug: "3-2-1-takeoff",
    title: "3,2,1 Takeoff",
    excerpt:
      "Introducing Takeoff, an app about sports takes thats really about the best way to use rngo.",
    date: "2026-12-08",
    type: "takeoff",
    releases: [],
  },
  {
    slug: "batch-channel",
    title: "Batch Channel",
    excerpt: "Load lots of backdated data in batches, or in bulk with CSV files.",
    date: "2026-11-30",
    type: "release-notes",
    releases: [
      { repo: "rngo", version: "0.42.0" },
      { repo: "agent", version: "0.8.0" },
    ],
  },
  {
    slug: "stabilizing",
    title: "Stabilizing",
    excerpt: "Version the spec format, tighten the Rust API and fail loudly on invalid specs.",
    date: "2026-11-23",
    type: "release-notes",
    releases: [
      { repo: "rngo", version: "0.41.0" },
      { repo: "agent", version: "0.7.0" },
    ],
  },
  {
    slug: "prototypes-and-scenarios",
    title: "Prototypes & Scenarios",
    excerpt: "Share parameters among effects and eval spec variants.",
    date: "2026-11-10",
    type: "release-notes",
    releases: [
      { repo: "rngo", version: "0.40.0" },
      { repo: "agent", version: "0.6.0" },
    ],
  },
  {
    slug: "break-stuff",
    title: "Break Stuff",
    excerpt: "Rename run to eval, schemas to generators, and flatten channels.",
    date: "2026-10-23",
    type: "release-notes",
    releases: [
      { repo: "rngo", version: "0.39.0" },
      { repo: "agent", version: "0.5.0" },
    ],
  },
  {
    slug: "channeling",
    title: "Channeling",
    excerpt: "Template format, realtime simulations and a millisecond clock.",
    date: "2026-10-02",
    type: "release-notes",
    releases: [
      { repo: "rngo", version: "0.38.0" },
      { repo: "agent", version: "0.4.0" },
    ],
  },
  {
    slug: "less-slow",
    title: "Less Slow",
    excerpt: "Performance improvements.",
    date: "2026-09-25",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.37.0" }],
  },
  {
    slug: "proxies-and-audits",
    title: "Proxies & Audits",
    excerpt: "Add Proxy and Audit concepts.",
    date: "2026-09-18",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.36.0" }],
  },
  {
    slug: "log-jam",
    title: "Log Jam",
    excerpt: "Move references and signals into the SQLite run log.",
    date: "2026-08-28",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.35.0" }],
  },
  {
    slug: "a-better-run-log",
    title: "A Better Run Log",
    excerpt: "Improve the naming and structure of the run log",
    date: "2026-08-21",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.34.0" }],
  },
  {
    slug: "rngo-skill",
    title: "rngo Skill",
    excerpt: "Build a unified rngo skill to handle all rngo operations.",
    date: "2026-08-14",
    type: "release-notes",
    releases: [{ repo: "agent", version: "0.3.0" }],
  },
  {
    slug: "goodbye-systems-hello-channels",
    title: "Goodbye Systems, Hello Channels!",
    excerpt: "Use a better abstraction for routing effects and signals.",
    date: "2026-08-07",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.33.0" }],
  },
  {
    slug: "invariants",
    title: "Invariants",
    excerpt: "Set expectations of simulation state.",
    date: "2026-07-31",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.32.0" }],
  },
  {
    slug: "agent-skills",
    title: "Agent Skills",
    excerpt: "Teach your coding agent how to use rngo.",
    date: "2026-07-24",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.31.0" }],
  },
  {
    slug: "custom-schema-types",
    title: "Custom Schema Types",
    excerpt: "An initial step towards user-defined schema types.",
    date: "2026-07-17",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.30.0" }],
  },
  {
    slug: "rngo-init",
    title: "rngo init",
    excerpt: "Added a new `rngo init` command that sets up your project in one step.",
    date: "2026-07-10",
    type: "release-notes",
    releases: [{ repo: "rngo", version: "0.29.0" }],
  },
];
