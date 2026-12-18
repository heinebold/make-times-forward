// semantic-release configuration — the versioning seam: the
// `release` job in .github/workflows/ci.yml runs this on every push
// to main (after gate + e2e pass). Recorded state: the git tag
// v<x.y.z> plus the GitHub Release with generated notes. Deliberately
// WITHOUT @semantic-release/git (no release commits — the plugin's
// own README recommends against it, settled) and WITHOUT the npm
// plugin (we ship a container image, not a package). Standard
// analyzer rules — a pure docs/chore push to main releases nothing
// (settled), and the lineage starts as a fresh v1.0.0 over the full
// history (settled, no seeded tag).
//
// The github plugin runs with its issue/PR machinery switched off
// (successCommentCondition/failCommentCondition: false): its
// issue/PR comments and "automated release is failing" tracking
// issues are features this repo does not consume, but whose GraphQL
// reads on repository.issues demand `issues: write` on the
// GITHUB_TOKEN. Skipping the machinery keeps the token minimal.
export default {
  branches: ["main"],
  plugins: [
    "@semantic-release/commit-analyzer",
    "@semantic-release/release-notes-generator",
    [
      "@semantic-release/github",
      { successCommentCondition: false, failCommentCondition: false },
    ],
  ],
};
