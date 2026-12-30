#!/bin/bash
# Local test copy that borrows an Electron that is already on this computer: dev.sh <folder with electron> <its program>
set -e
cd "$(dirname "$0")/.."; rm -rf dist/dev; mkdir -p dist; cp -al "$1" dist/dev; rm -rf dist/dev/resources dist/dev/README.txt; mkdir -p dist/dev/resources/app
mv "dist/dev/$2" dist/dev/pet-desktop; ln -s "$PWD/app" dist/dev/resources/app/app; cp package.json dist/dev/resources/app/
