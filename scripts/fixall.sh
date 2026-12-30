#!/usr/bin/env bash
# Runs the solution search for several levels at once.
printf '%s\n' "$@" | xargs -P 7 -I{} npx tsx scripts/probe.ts {} --fix --seconds="${SECONDS_EACH:-35}"
