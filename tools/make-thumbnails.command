#!/bin/bash
# Double-click to refresh the Overview pictures. Needs Node.js 22 or newer (nodejs.org).
cd "$(dirname "$0")/.."
node tools/make-thumbnails.js
read -p "Press Enter to close"
