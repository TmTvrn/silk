#!/usr/bin/env bash
# Makes public/hotel from every finished picture there is.
#   assets/hotel/make-all.sh <folder of results> <folder from own.js> [folder for contact sheets] [layers] [floors]
set -euo pipefail
cd "$(dirname "$0")/../.."
results=$1 own=$2 sheets=${3:-} layers=${4:-back landing near rails house} floors=${5:-lobby linen kitchens ballroom garden nursery loom roof}
names=(lobby linen kitchens ballroom garden nursery loom roof)
declare -A picture=([back]=1-back-wall [landing]=2-doorway [near]=3-side-rooms)
for floor in "${!names[@]}"; do
  name=${names[$floor]}
  [[ " $floors " == *" $name "* ]] || continue
  for layer in $layers; do
    if [ "$layer" = rails ]; then
      [ -f "$results/$name-4-hanging.jpg" ] && python3 assets/hotel/make-rails.py --floor "$floor" --results "$results" --own "$own" ${sheets:+--sheet "$sheets/$name-rails.jpg"}
      continue
    fi
    [ "$layer" = house ] && continue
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
    # Its windows are full of sky, and would be lighter than the shaft.
    [ "$name-$layer" = roof-near ] && more+=(--brightest 0.42)
    python3 assets/hotel/make-layer.py --floor "$floor" --layer "$layer" --color "$color" --own "$own" "${more[@]}"
  done
done
# What is the same on every floor, and what moves by itself.
if [[ " $layers " == *" house "* ]]; then
  doors=()
  [ -f "$results/lift-doors-height.jpg" ] && doors=(--height "$results/lift-doors-height.jpg")
  python3 assets/hotel/make-layer.py --floor 8 --layer door --color "$results/lift-doors.jpg" --own "$own" --most 170 ${doors[@]+"${doors[@]}"} ${sheets:+--sheet "$sheets/house-door.jpg"}
  python3 assets/hotel/make-piece.py --results "$results" ${sheets:+--sheet "$sheets/pieces.jpg"}
fi
