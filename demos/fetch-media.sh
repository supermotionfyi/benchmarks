#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

COMMIT=32a303c906d38e8688fc268ba843d9d7610f129a
BASE="https://raw.githubusercontent.com/dmtrKovalenko/fframes/$COMMIT"

if command -v sha256sum >/dev/null; then
  sum() { sha256sum "$1" | cut -d' ' -f1; }
else
  sum() { shasum -a 256 "$1" | cut -d' ' -f1; }
fi

known=$(cut -f1 media.tsv | sort -u)
wanted="${*:-$known}"
for demo in $wanted; do
  grep -qx -- "$demo" <<<"$known" || { echo "fetch-media: no media listed for $demo" >&2; exit 2; }
done

listed() { case " $(echo $wanted) " in *" $1 "*) return 0 ;; *) return 1 ;; esac; }

while IFS=$'\t' read -r demo want source target; do
  listed "$demo" && [[ $source != derived ]] || continue
  if [[ -f $target && $(sum "$target") == "$want" ]]; then continue; fi
  mkdir -p "$(dirname "$target")"
  curl -fsSL --retry 3 -o "$target.part" "$BASE/$source"
  got=$(sum "$target.part")
  if [[ $got != "$want" ]]; then
    rm -f "$target.part"
    echo "fetch-media: $source has SHA-256 $got, expected $want" >&2
    exit 1
  fi
  mv "$target.part" "$target"
  echo "fetched $target"
done <media.tsv

python3 derive-media.py $wanted

while IFS=$'\t' read -r demo want source target; do
  listed "$demo" && [[ $source == derived ]] || continue
  [[ $(sum "$target") == "$want" ]] || { echo "fetch-media: $target does not match its SHA-256" >&2; exit 1; }
done <media.tsv
echo "fetch-media: done"
