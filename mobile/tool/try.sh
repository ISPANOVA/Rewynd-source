#!/bin/bash
# On an Android emulator: 1) the editor's test, 2) the finished app with no internet. The builds are made before, because the
# machine has too little memory for a build and an emulator together.
mkdir -p ../try; exec > >(tee -a ../try.log) 2>&1; P=com.qumrh.app
ADB=$(which adb); adb() { timeout 120 "$ADB" "$@"; }
adb logcat -G 16M; adb logcat -c; adb install -r "$1"; adb shell am start -n $P/.MainActivity
for i in $(seq 1 100); do
  sleep 8; adb logcat -d -s flutter > ../try/test.txt
  grep -qE "All tests passed|Some tests failed" ../try/test.txt && break
done
grep -aE "RESULT|passed|failed|EXCEPTION|Expected|Actual|Error" ../try/test.txt | tail -40
adb logcat -d | grep -E "AndroidRuntime|FATAL|Transformer|ProVideo|E MediaCodec" | tail -80 > ../try/system.txt
adb uninstall $P
echo "---- the finished app"
adb shell svc wifi disable; adb shell svc data disable; sleep 3; adb logcat -c
adb install -r "$2"; adb shell am start -W -n $P/.MainActivity; sleep 10; adb exec-out screencap -p > ../try/1.png
S=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${S%x*} H=${S#*x}
adb shell input tap $((W/2)) $((H*915/1000)); sleep 5; adb exec-out screencap -p > ../try/2.png
adb shell am start -W -a android.intent.action.VIEW -d "qumrh://u/samir" $P; sleep 5; adb exec-out screencap -p > ../try/3.png
adb shell input keyevent 4; sleep 2; adb shell input tap $((W*30/100)) $((H*95/100)); sleep 4; adb exec-out screencap -p > ../try/4.png
echo "alive: $(adb shell pidof $P)"; adb shell dumpsys meminfo $P | grep -E "TOTAL PSS|TOTAL:" 
adb logcat -d | grep -E "flutter|AndroidRuntime|FATAL" | tail -80 > ../try/app.txt
for f in ../try/*.png; do ffmpeg -v error -y -i $f -vf scale=360:-1 $f.jpg && rm $f; done
grep -q "All tests passed" ../try/test.txt
