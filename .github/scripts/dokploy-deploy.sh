#!/usr/bin/env bash
set -euo pipefail

[[ ${SSH_ORIGINAL_COMMAND:-} == deploy ]]
cd "$HOME/knowledgehub-deploy"
read -r log_directory < log-directory
marker=$(mktemp)
trap 'rm -f "$marker"' EXIT
curl --fail --silent --show-error --config webhook >/dev/null

for ((attempt = 0; attempt < 180; attempt++)); do
  log=$(find "$log_directory" -maxdepth 1 -type f -newer "$marker" -print -quit)
  if [[ -n "$log" ]]; then
    if grep -Fq 'Docker Compose Deployed:' "$log"; then
      curl --fail --silent --retry 12 --retry-all-errors --retry-delay 3 http://127.0.0.1:35481/health >/dev/null
      curl --fail --silent --retry 12 --retry-all-errors --retry-delay 3 http://127.0.0.1:35480/ >/dev/null
      echo 'KnowledgeHub deployment verified'
      exit 0
    fi
    if grep -Fq 'Error occurred' "$log"; then
      echo 'Dokploy reported a deployment error' >&2
      exit 1
    fi
  fi
  sleep 3
done
echo 'Timed out waiting for Dokploy' >&2
exit 1
