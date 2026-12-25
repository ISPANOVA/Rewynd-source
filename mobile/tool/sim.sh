#!/bin/bash
# On a Mac: the editor's test on an iPhone simulator, then a few pictures of the app (against an address that does not answer).
mkdir -p ../sim; exec > >(tee ../sim.log) 2>&1
X=$(ls -d /Applications/Xcode_[0-9]*.app | grep -vi beta | sort -V | tail -1); [ -n "$X" ] && sudo xcode-select -s "$X"
U=$(xcrun simctl list devices available | grep -E "iPhone 1[5-9]" | tail -1 | grep -oE "[0-9A-F-]{36}"); xcrun simctl list devices available | grep iPhone | tail -5; echo "using $U"
xcrun simctl boot "$U"; xcrun simctl bootstatus "$U" | tail -1
flutter pub get | tail -1
flutter test integration_test/edit_test.dart -d "$U" & T=$!; ( sleep 840; kill $T 2>/dev/null ) & wait $T; R=$?; echo "test exit $R"
flutter build ios --simulator --debug --dart-define=QBASE=http://127.0.0.1:9 | tail -3
xcrun simctl install "$U" build/ios/iphonesimulator/Runner.app; xcrun simctl launch "$U" com.qumrh.app; sleep 12; xcrun simctl io "$U" screenshot ../sim/1.png
xcrun simctl openurl "$U" "qumrh://u/samir"; sleep 5; xcrun simctl io "$U" screenshot ../sim/2.png
xcrun simctl spawn "$U" launchctl list | grep qumrh; sips -Z 900 ../sim/*.png >/dev/null
exit $R
