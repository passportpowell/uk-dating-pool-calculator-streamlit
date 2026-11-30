import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
// The footer names the exact build. Vercel provides the commit; local builds
// read Git, or BUILD_COMMIT when built from a copy without .git.
function buildCommit() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  if (process.env.BUILD_COMMIT) return process.env.BUILD_COMMIT;
  try {
    return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "unknown";
  }
}
// Evidence version: manifest check date plus a hash of every pinned source.
function evidenceVersion() {
  const manifest = JSON.parse(readFileSync("public/evidence/manifest.json", "utf8"));
  const hash = createHash("sha256")
    .update(manifest.sources.map((s) => s.sha256).join(""))
    .digest("hex");
  return `${manifest.checked} · ${hash.slice(0, 8)}`;
}
export default {
  env: {
    NEXT_PUBLIC_BUILD_COMMIT: buildCommit(),
    NEXT_PUBLIC_EVIDENCE_VERSION: evidenceVersion(),
  },
  async headers() {
    return [{source:'/:path*',headers:[
      {key:'X-Content-Type-Options',value:'nosniff'},
      {key:'X-Frame-Options',value:'DENY'},
      {key:'Referrer-Policy',value:'no-referrer'},
      {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
      {key:'Content-Security-Policy',value:"base-uri 'self'; object-src 'none'; frame-ancestors 'none'"},
    ]}];
  },
};
