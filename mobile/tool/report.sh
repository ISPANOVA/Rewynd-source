#!/bin/bash
# Writes a job's log (and pictures) to the branch "phone-out", so the result can be read without opening GitHub.
name=$1 state=$2 log=$3 dir=$4; log=$(cd "$(dirname "$log")" && pwd)/$(basename "$log")
[ -d "$dir" ] && dir=$(cd "$dir" && pwd) || dir=
w=$(mktemp -d); cd "$w"; git init -q; git config user.name bot; git config user.email bot@qumrh.com
git remote add origin "https://x-access-token:$GH_TOKEN@github.com/$GITHUB_REPOSITORY"
for i in 1 2 3 4 5; do
  if git fetch -q --depth 1 origin phone-out 2>/dev/null; then git checkout -qB phone-out FETCH_HEAD; else git checkout -qB phone-out; fi
  rm -rf "$name"; mkdir "$name"; echo "$state $GITHUB_SHA $(date -u +%FT%TZ)" > "$name/state.txt"
  [ -f "$log" ] && tr '\r' '\n' < "$log" | grep -av '^\[[= ]*\]' | tail -c 400000 > "$name/log.txt"; [ -n "$dir" ] && cp -r "$dir" "$name/files"
  git add -A; git commit -qm "$name: $state"; git push -q origin phone-out && break; sleep $((RANDOM % 8 + 2))
done
