# Python with numpy and a folder for half-finished work.   source tools/pass/env.sh, from the root of the project
# PY is another Python than the one inside Blender on a Mac: PY=python3 tools/pass/build.sh
PY=${PY:-/Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13}
WORK=${WORK:-tools/pass/.cache}
command -v "$PY" > /dev/null || { echo "No Python at $PY. Set PY to one that has numpy." >&2; exit 1; }
"$PY" -c 'import numpy' || exit 1
