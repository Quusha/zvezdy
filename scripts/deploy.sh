#!/usr/bin/env bash
# Публикация без GitHub Actions: собрать и выложить dist в ветку gh-pages.
# Использование: VITE_API_URL=https://script.google.com/macros/s/.../exec bash scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
REPO_URL="$(git remote get-url origin)"
BASE=/zvezdy/ npm run build
touch dist/.nojekyll
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C .. config user.name)" -c user.email="$(git -C .. config user.email)" commit -q -m "Публикация $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -q -f "$REPO_URL" gh-pages
rm -rf .git
echo "Опубликовано в ветку gh-pages"
