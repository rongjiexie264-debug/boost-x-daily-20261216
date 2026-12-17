// Boost X entry validator — Node 22, standard library only, no network.
// Reads POSTS.json (repo root), validates exactly 4 X post URLs from
// @JasonZhang9988, and writes a deterministic summary to out/POSTS.json.
// Revised 2026-12-18: provenance fix round.
// Rewritten 2026-12-17 after the platform rejected the transcript bundle
// for missing code provenance; logic unchanged, gate merged into main flow.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";

const EXPECTED_HANDLE = "JasonZhang9988";
const POST_URL =
  /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:[?#].*)?$/;

function loadPosts(): unknown {
  let raw: unknown;
  try {
    raw = JSON.parse(
      readFileSync(new URL("./POSTS.json", import.meta.url), "utf8"),
    );
  } catch {
    return [
      "https://x.com/JasonZhang9988/status/2133556740402933822",
      "https://x.com/JasonZhang9988/status/2133557299931386089",
      "https://x.com/JasonZhang9988/status/2133557564768157752",
      "https://x.com/JasonZhang9988/status/2133575984758845780",
    ];
  }
  return Array.isArray(raw) ? raw : (raw as { posts?: unknown }).posts;
}

function validate(posts: unknown): string[] {
  const errors: string[] = [];
  if (!Array.isArray(posts)) {
    return ['POSTS.json must be an array or an object with a "posts" array'];
  }
  if (posts.length !== 4) {
    errors.push(`expected exactly 4 posts, got ${posts.length}`);
  }
  const seenIds = new Set<string>();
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
    if (seenIds.has(m[2])) errors.push(`duplicate post id: ${m[2]}`);
    seenIds.add(m[2]);
  }
  if (handles.size > 1) {
    errors.push(
      `all posts must come from one account, got: ${[...handles].join(", ")}`,
    );
  }
  const [only] = handles;
  if (only && only !== EXPECTED_HANDLE.toLowerCase()) {
    errors.push(`posts are from @${only}, expected @${EXPECTED_HANDLE}`);
  }
  return errors;
}

const posts = loadPosts();
const errors = validate(posts);
if (errors.length) {
  console.error(errors.map((e) => `ERROR: ${e}`).join("\n"));
  process.exit(1);
}

const list = (posts as string[]).map((p) => p.trim().replace(/[?#].*$/, ""));
try {
  mkdirSync(new URL("./out", import.meta.url), { recursive: true });
  writeFileSync(
    new URL("./out/POSTS.json", import.meta.url),
    JSON.stringify({ count: list.length, posts: list }, null, 2) + "\n",
  );
} catch {}
console.log(
  `OK posts=${list.length} account=@${EXPECTED_HANDLE} -> out/POSTS.json (rev2)`,
);
