#!/usr/bin/env bash
# Makes public/hotel from every finished picture there is.
#   assets/hotel/make-all.sh <folder of results> <folder from own.js> [folder for contact sheets] [layers] [floors]
set -euo pipefail
cd "$(dirname "$0")/../.."
results=$1 own=$2 sheets=${3:-} layers=${4:-back landing near} floors=${5:-lobby linen kitchens ballroom garden nursery loom roof}
names=(lobby linen kitchens ballroom garden nursery loom roof)
declare -A picture=([back]=1-back-wall [landing]=2-doorway [near]=3-side-rooms)
for floor in "${!names[@]}"; do
  name=${names[$floor]}
  [[ " $floors " == *" $name "* ]] || continue
  for layer in $layers; do
    color=$results/$name-${picture[$layer]}.jpg
    [ -f "$color" ] || continue
    more=()
    [ -f "${color%.jpg}-height.jpg" ] && more+=(--height "${color%.jpg}-height.jpg")
    [ -n "$sheets" ] && more+=(--sheet "$sheets/$name-$layer.jpg")
    # The Linen's washing hangs across the join, and no other storey has the same.
    [ "$name-$layer" = linen-back ] && more+=(--seam ease)
    # The Roof's wheels are for spokes to turn in, and its sky was painted too light to fight in front of.
    [ "$name-$layer" = roof-back ] && more+=(--sky 0.72)
    # The rooms at the sides are dim, and nobody goes there.
    [ "$layer" = near ] && more+=(--best 72)
    python3 assets/hotel/make-layer.py --floor "$floor" --layer "$layer" --color "$color" --own "$own" "${more[@]}"
  done
done
