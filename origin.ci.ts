import { origin } from "@origin/ci";

origin({
  on: { push: { branches: ["main"] } },
  jobs: {
    "github-mirror": {
      inputs: ["**"],
      alwaysRun: true,
      runOnEmptyPush: true,
      secrets: ["GITHUB_MIRROR_TOKEN"],
      egress: { allow: ["github.com"] },
      steps: [
        [
          'token="${GITHUB_MIRROR_TOKEN:-${ORIGIN_SECRET_GITHUB_MIRROR_TOKEN:-}}"',
          'if [ -z "$token" ]; then',
          '  echo "GITHUB_MIRROR_TOKEN is not set. Skipping the GitHub mirror."',
          "  exit 0",
          "fi",
          'remote="https://x-access-token:${token}@github.com/dnatheist/replication-quotient.git"',
          'git push "$remote" HEAD:refs/heads/main',
          'git push "$remote" --tags',
          'echo "Pushed main and tags to github.com/dnatheist/replication-quotient."',
        ].join("\n"),
      ],
    },
  },
});
