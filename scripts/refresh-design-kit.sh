#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
kit=kits/design-kit
url=https://github.com/stevencasteel/design-kit.git
export GIT_TERMINAL_PROMPT=0

stamp="$kit/.git/design-kit-last-refresh"
if [ -L kits ] || [ -L "$kit" ] || [ -L "$kit/.git" ] || [ -L "$stamp" ]; then
    echo "Unexpected Design Kit symlink. Refresh stopped." >&2
    exit 1
fi

if [ ! -e "$kit" ]; then
    git clone --branch main --single-branch "$url" "$kit"
else
    if [ ! -d "$kit/.git" ] ||
       [ "$(git -C "$kit" remote get-url origin)" != "$url" ] ||
       [ "$(git -C "$kit" branch --show-current)" != main ] ||
       [ -n "$(git -C "$kit" status --porcelain)" ]; then
        echo "Unexpected or modified Design Kit checkout. Refresh stopped." >&2
        exit 1
    fi
    last=$(cat "$stamp" 2>/dev/null || true)
    now=$(date +%s)
    if [ "$last" -le "$now" ] 2>/dev/null && [ "$last" -gt "$((now - 86400))" ]; then
        git -C "$kit" log -1 --format='Design Kit %h (checked within 24 hours)'
        exit 0
    fi
    git -C "$kit" fetch origin main
    if ! git -C "$kit" merge-base --is-ancestor HEAD FETCH_HEAD; then
        echo "Design Kit has local or divergent commits. Refresh stopped." >&2
        exit 1
    fi
    git -C "$kit" merge --ff-only FETCH_HEAD
fi
date +%s > "$stamp"
git -C "$kit" log -1 --format='Design Kit %h %s'
