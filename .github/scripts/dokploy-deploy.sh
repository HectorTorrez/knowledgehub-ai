#!/usr/bin/env bash
set -euo pipefail

[[ ${SSH_ORIGINAL_COMMAND:-} == deploy ]]
exec sudo -n /usr/local/sbin/knowledgehub-rollout
