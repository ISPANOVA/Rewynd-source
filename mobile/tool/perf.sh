#!/bin/bash
# The same swipes on the version from before and on this one, on the same emulator.
mkdir -p ../perf; exec > >(tee -a ../perf.log) 2>&1; P=com.qumrh.app; ADB=$(which adb); adb() { timeout 120 "$ADB" "$@"; }
python3 tool/perf_srv.py "$RUNNER_TEMP/media" & sleep 45; curl -s "localhost:8799/api/s/feed" | head -c 200; echo
adb logcat -G 16M; adb shell settings put global window_animation_scale 0
for round in 1 2; do for v in before now; do
  adb uninstall $P >/dev/null; adb install -r "$RUNNER_TEMP/$v.apk" >/dev/null; adb logcat -c; adb shell am start -n $P/.MainActivity >/dev/null
  for i in $(seq 1 45); do sleep 5; adb logcat -d -s flutter > ../perf/$v$round.txt; grep -qE "All tests passed|Some tests failed" ../perf/$v$round.txt && break; done
  echo "==== $v ($round)"; grep -aE "RESULT|passed|failed|Exception|Expected" ../perf/$v$round.txt | cut -c1-600 | tail -8
  adb exec-out screencap -p > ../perf/$v.png
done; done
kill %1 2>/dev/null
for f in ../perf/*.png; do ffmpeg -v error -y -i $f -vf scale=360:-1 $f.jpg && rm $f; done
grep -q "RESULT full" ../perf/now1.txt
