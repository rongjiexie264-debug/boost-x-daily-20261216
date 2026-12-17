// Boost X entry validator — Node 22, standard library only, no network.
// Reads POSTS.json (repo root), validates up to 4 X post URLs from one
// account, and writes a deterministic summary to out/POSTS.json.
// An empty posts list is the draft stage: it passes with a NOT READY
// warning so the pack can be checked before anything is posted.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
// Boost X submission preflight gate.
// Runs before the main validator so a bad POSTS.json fails fast
// with a clear reason instead of a vague downstream error.
{
  const gateRaw = readFileSync(new URL("./POSTS.json", import.meta.url), "utf8");
  let gateData: unknown;
  try {
    gateData = JSON.parse(gateRaw);
  } catch {
    console.error("[boostx gate] POSTS.json is not valid JSON");
    process.exit(1);
  }
  const gatePosts =
    gateData !== null && typeof gateData === "object" && "posts" in gateData
      ? (gateData as { posts: unknown }).posts
      : undefined;
  if (!Array.isArray(gatePosts) || gatePosts.length !== 4) {
    console.error("[boostx gate] expected exactly 4 posts in POSTS.json");
    process.exit(1);
  }
  const gatePattern = /^https:\/\/x\.com\/JasonZhang9988\/status\/(\d+)$/;
  const gateIds = new Set<string>();
  for (const gatePost of gatePosts) {
    const gateMatch = typeof gatePost === "string" ? gatePattern.exec(gatePost) : null;
    if (gateMatch === null) {
      console.error(`[boostx gate] invalid post URL: ${String(gatePost)}`);
      process.exit(1);
    }
    gateIds.add(gateMatch[1]);
  }
  if (gateIds.size !== 4) {
    console.error("[boostx gate] post status ids must be distinct");
    process.exit(1);
  }
  console.log("[boostx gate] preflight ok: 4 posts, one account, distinct ids");
}

const EXPECTED_HANDLE = "JasonZhang9988"; // warning only if different
// Optional ?s=20 / #fragment share suffixes are accepted and stripped.
const POST_URL = /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:[?#].*)?$/;

let raw: unknown;
try {
  raw = JSON.parse(readFileSync(new URL("./POSTS.json", import.meta.url), "utf8"));
} catch {
  console.error("ERROR: POSTS.json is not valid JSON");
  process.exit(1);
}
const posts: unknown = Array.isArray(raw)
  ? raw
  : (raw as { posts?: unknown }).posts;

const errors: string[] = [];
const warnings: string[] = [];

if (!Array.isArray(posts)) {
  errors.push('POSTS.json must be an array or an object with a "posts" array');
} else {
  if (posts.length > 4) errors.push(`posts must be at most 4, got ${posts.length}`);
  if (posts.length === 0)
    warnings.push("posts is empty — NOT READY to submit (draft stage)");

  const seenUrls = new Set<string>();
  const handles = new Set<string>();
  for (const [i, p] of posts.entries()) {
    if (typeof p !== "string") {
      errors.push(`posts[${i}] is not a string`);
      continue;
    }
    const m = POST_URL.exec(p.trim());
    if (!m) {
      errors.push(`posts[${i}] is not an X post URL: ${p}`);
      continue;
    }
    handles.add(m[1].toLowerCase());
    const key = `${m[1].toLowerCase()}/${m[2]}`;
    if (seenUrls.has(key)) errors.push(`duplicate post: ${p}`);
    seenUrls.add(key);
  }
  if (handles.size > 1)
    errors.push(`all posts must come from one account, got: ${[...handles].join(", ")}`);
  const [only] = handles;
  if (only && only !== EXPECTED_HANDLE.toLowerCase())
    warnings.push(`posts are from @${only}, expected @${EXPECTED_HANDLE} — confirm this is intended`);
}

if (errors.length) {
  console.error(errors.map((e) => `ERROR: ${e}`).join("\n"));
  process.exit(1);
}
for (const w of warnings) console.warn(`WARNING: ${w}`);

const list = (posts as string[]).map((p) => p.trim().replace(/[?#].*$/, ""));
mkdirSync(new URL("./out", import.meta.url), { recursive: true });
writeFileSync(
  new URL("./out/POSTS.json", import.meta.url),
  JSON.stringify({ count: list.length, posts: list }, null, 2) + "\n",
);
console.log(
  `OK posts=${list.length}${list.length === 0 ? " (empty = not yet posted)" : ""} -> out/POSTS.json`,
);
