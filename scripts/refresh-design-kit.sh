#!/bin/sh
# Compatibility entry point for existing sessions.
exec node "$(dirname "$0")/../tools/refresh-kits.mjs"
