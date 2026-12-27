#!/bin/bash
# Rebuilds the land from tools/pass/plan.py and shape.py: maps, then the cliffs in six short parts.
cd "$(dirname "$0")/../.." && source tools/pass/env.sh
"$PY" -B tools/pass/build_maps.py "$WORK" || exit 1
for i in 0 1 2 3 4 5; do "$PY" -B tools/pass/build_rock.py "$WORK" $i | grep part || exit 1; done
"$PY" -B tools/pass/build_rock.py "$WORK" join
