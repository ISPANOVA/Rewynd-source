#!/bin/bash
mkdir -p ../try; adb logcat -c
timeout 1800 flutter test integration_test/edit_test.dart -d emulator-5554 2>&1 | tee -a ../try.log; r=${PIPESTATUS[0]}
adb logcat -d | grep -E "flutter|FATAL|AndroidRuntime|ProVideo|Transformer" | tail -200 > ../try/logcat.txt
for f in $(adb shell run-as com.qumrh.app ls files 2>/dev/null | tr -d '\r' | grep "^try-"); do adb exec-out run-as com.qumrh.app cat files/$f > ../try/$f; done
exit $r
