#!/usr/bin/env bash
# Snapshot only project sources in a standalone local repository.
set -euo pipefail
mkdir -p .codex-run
snapshot="$PWD/.codex-run/sources"
if [ ! -d "$snapshot/.git" ]; then git init -b main "$snapshot"; fi
tar --exclude=agent/dist -cf - *.md upstream.lock package*.json .gitignore .env.example .github web scripts agent engine benchmarks tests $(test ! -f LICENSE || echo LICENSE) | tar -xf - -C "$snapshot"
git -C "$snapshot" add .
git -C "$snapshot" -c user.name=LabWeave -c user.email=local@labweave.invalid commit -m "${1:-Local development snapshot}"
git -C "$snapshot" bundle create "$PWD/.codex-run/labweave.bundle" --all
git -C "$snapshot" bundle verify "$PWD/.codex-run/labweave.bundle"
