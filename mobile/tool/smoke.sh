#!/bin/bash
# The finished app on an emulator with no internet: does it open, move between pages, and stay up?
exec > >(tee -a smoke.log) 2>&1
ADB=$(which adb); adb() { timeout 90 "$ADB" "$@"; }
set -x; mkdir -p smoke; P=com.qumrh.app
adb shell svc wifi disable; adb shell svc data disable; sleep 3
adb install -r "$1"; adb logcat -c; adb shell am start -W -n $P/.MainActivity; sleep 9
adb exec-out screencap -p > smoke/1.png; S=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${S%x*} H=${S#*x}
adb shell input tap $((W/2)) $((H*94/100)); sleep 4; adb exec-out screencap -p > smoke/2.png
adb shell input tap $((W*30/100)) $((H*94/100)); sleep 4; adb exec-out screencap -p > smoke/3.png
adb shell am start -W -a android.intent.action.VIEW -d "qumrh://u/samir"; sleep 4; adb exec-out screencap -p > smoke/4.png
adb shell pidof $P > smoke/alive.txt; adb logcat -d | grep -E "flutter|AndroidRuntime|FATAL|$P" | tail -150 > smoke/logcat.txt
