#!/usr/bin/env bash
# Linux VPS (Hermes in Docker): copies the helper scripts into the Hermes data folder.
# Run from the repo root after every change to hermes/scripts:  ./hermes/deploy.sh
set -euo pipefail
D=${HERMES_DATA:-/srv/hermes-data}
sudo mkdir -p $D/scripts
sudo cp hermes/scripts/*.py hermes/scripts/*.json $D/scripts/
for n in ats-greenhouse ats-lever ats-ashby recalc summary; do
  sudo cp hermes/scripts/dispatch.py $D/scripts/$n.py
done
sudo chown -R 10000:10000 $D/scripts   # the Hermes container runs as UID 10000
echo "Deployed scripts to $D/scripts"
