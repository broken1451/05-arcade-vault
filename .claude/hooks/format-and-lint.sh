#!/bin/bash
# PostToolUse hook (Write|Edit): corre Prettier y ESLint sobre el archivo tocado.

file=$(jq -r '.tool_input.file_path // empty')
[ -z "$file" ] && exit 0
[ -f "$file" ] || exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
case "$file" in
  "$root"/*) ;;
  *) exit 0 ;;
esac
case "$file" in
  */node_modules/*|*/.next/*|*/.git/*|*/references/*) exit 0 ;;
esac

cd "$root" || exit 0

# Quita todas las líneas en blanco del código (no de .md/.mdx, donde rompería el formato).
case "$file" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.json|*.css)
    tmp=$(mktemp) && awk 'NF' "$file" >"$tmp" && cat "$tmp" >"$file"
    rm -f "$tmp"
    ;;
esac

case "$file" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.json|*.css|*.md|*.mdx|*.html|*.yml|*.yaml)
    npx --no-install prettier --write "$file" >/dev/null 2>&1
    ;;
esac

case "$file" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs)
    out=$(npx --no-install eslint --fix "$file" 2>&1)
    if [ $? -ne 0 ]; then
      echo "ESLint encontró problemas en $file:" >&2
      echo "$out" >&2
      exit 2
    fi
    ;;
esac

exit 0
