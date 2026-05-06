#!/usr/bin/env bash
# Local HTTP server so the site loads with http://127.0.0.1:8080 (not file://).
# Error -102 (connection refused) means nothing was listening—run this first and keep the terminal open.
set -e
cd "$(dirname "$0")"
echo "World Coins — open in your browser:"
echo "  http://127.0.0.1:8080"
echo "Keep this window open. Press Ctrl+C to stop."
exec python3 -m http.server 8080
