#!/bin/bash
# The iPhone app for TestFlight and the App Store: built, signed by Apple's own servers (no certificate is kept anywhere) and sent.
set -eo pipefail
LOG="$PWD/../ios.log"; : > "$LOG"; . tool/apple.env
say() { echo "== $*" | tee -a "$LOG"; }
T="${RUNNER_TEMP:-/tmp}"
[ -n "$APPLE_KEY" ] || { say "the secret APPLE_KEY is missing"; exit 1; }
[ -n "$KEY_ID" ] && [ -n "$ISSUER_ID" ] || { say "tool/apple.env is not filled in"; exit 1; }
mkdir -p "$HOME/.appstoreconnect/private_keys"; K="$HOME/.appstoreconnect/private_keys/AuthKey_$KEY_ID.p8"
( umask 077; printf '%s\n' "$APPLE_KEY" | tr -d '\r' > "$K" ); trap 'rm -f "$K"' EXIT
grep -q 'BEGIN PRIVATE KEY' "$K" || { say "APPLE_KEY does not look like the .p8 file"; exit 1; }
X=$(ls -d /Applications/Xcode_[0-9]*.app | grep -vi beta | sort -V | tail -1); [ -n "$X" ] && sudo xcode-select -s "$X"
xcodebuild -version | tee -a "$LOG"
flutter pub get
flutter build ios --release --no-codesign 2>&1 | tee -a "$LOG" | tail -5
say archive
xcodebuild -workspace ios/Runner.xcworkspace -scheme Runner -configuration Release -destination 'generic/platform=iOS' -archivePath "$T/Runner.xcarchive" archive CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY= > "$T/archive.txt" 2>&1 || { grep -E "error|warning: .*sign" "$T/archive.txt" | tail -30 | tee -a "$LOG"; tail -20 "$T/archive.txt" | tee -a "$LOG"; exit 1; }
APP="$T/Runner.xcarchive/Products/Applications/Runner.app"
# what the app is allowed to do is read from its signature: an empty one that carries it, replaced by Apple's in the next step
cp ios/Runner/Runner.entitlements "$T/e.plist"
/usr/libexec/PlistBuddy -c "Add :application-identifier string $TEAM_ID.com.qumrh.app" -c "Add :com.apple.developer.team-identifier string $TEAM_ID" -c "Add :get-task-allow bool false" "$T/e.plist"
find "$APP/Frameworks" -maxdepth 1 \( -name '*.framework' -o -name '*.dylib' \) -print0 2>/dev/null | xargs -0 -I{} codesign -f -s - {} 2>&1 | tail -2
codesign -f -s - --entitlements "$T/e.plist" "$APP"
cat > "$T/o.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>teamID</key><string>$TEAM_ID</string><key>signingStyle</key><string>automatic</string><key>destination</key><string>export</string><key>manageAppVersionAndBuildNumber</key><false/><key>uploadSymbols</key><true/></dict></plist>
P
say sign
xcodebuild -exportArchive -archivePath "$T/Runner.xcarchive" -exportPath "$T/ipa" -exportOptionsPlist "$T/o.plist" -allowProvisioningUpdates -authenticationKeyPath "$K" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER_ID" 2>&1 | tee -a "$LOG" | tail -25
IPA=$(ls "$T"/ipa/*.ipa); ls -la "$IPA" | tee -a "$LOG"
say what is inside
rm -rf "$T/x"; mkdir "$T/x"; (cd "$T/x" && unzip -q "$IPA"); A=$(ls -d "$T"/x/Payload/*.app)
codesign -d --entitlements - --xml "$A" 2>/dev/null | plutil -convert xml1 -o - - | tee -a "$LOG"
codesign -dvv "$A" 2>&1 | grep -E "Authority|TeamId|Identifier" | tee -a "$LOG"
for k in CFBundleShortVersionString CFBundleVersion MinimumOSVersion UIDeviceFamily DTSDKName; do echo "$k $(plutil -extract $k json -o - "$A/Info.plist" 2>/dev/null)"; done | tee -a "$LOG"
ls "$A"/PrivacyInfo.xcprivacy | tee -a "$LOG"
say send
xcrun altool --upload-app -f "$IPA" -t ios --apiKey "$KEY_ID" --apiIssuer "$ISSUER_ID" 2>&1 | tee -a "$LOG" | tail -25
grep -qiE "No errors uploading|UPLOAD SUCCEEDED" "$LOG" || { say "the upload did not say it worked"; exit 1; }
say done
