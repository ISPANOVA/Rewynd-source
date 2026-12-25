#!/bin/bash
# On an Android emulator: posts through the phone's own uploader, and drafts (integration_test/send_test.dart). Then the finished app opens.
mkdir -p ../send; exec > >(tee -a ../send.log) 2>&1; P=com.qumrh.app
ADB=$(which adb); adb() { timeout 120 "$ADB" "$@"; }
adb logcat -G 16M; adb logcat -c; adb install -r "$1"; adb shell pm grant $P android.permission.POST_NOTIFICATIONS; adb shell am start -n $P/.MainActivity
for i in $(seq 1 60); do
  sleep 8; adb logcat -d -s flutter > ../send/test.txt
  grep -qE "All tests passed|Some tests failed" ../send/test.txt && break
done
adb shell dumpsys notification --noredact | grep -E "android.title|channel=" | head -20
grep -aE "RESULT|passed|failed|EXCEPTION|Expected|Actual|Error" ../send/test.txt | tail -40
adb logcat -d | grep -E "AndroidRuntime|FATAL|BackgroundDownloader|TaskWorker" | tail -60 > ../send/system.txt
adb uninstall $P; echo "---- the finished app"; adb logcat -c
adb install -r "$2"; adb shell am start -W -n $P/.MainActivity; sleep 14; adb exec-out screencap -p > ../send/1.png
adb shell am start -W -a android.intent.action.VIEW -d "https://qumrh.com/@smrh" $P; sleep 6; adb exec-out screencap -p > ../send/2.png
adb shell pm get-app-links $P | head -12
echo "alive: $(adb shell pidof $P)"; adb shell dumpsys meminfo $P | grep -E "TOTAL PSS|TOTAL:"
adb logcat -d | grep -E "flutter|AndroidRuntime|FATAL|Firebase" | tail -80 > ../send/app.txt
sudo apt-get install -y ffmpeg >/dev/null 2>&1
for f in ../send/*.png; do ffmpeg -v error -y -i $f -vf scale=360:-1 $f.jpg && rm $f; done
grep -q "All tests passed" ../send/test.txt
