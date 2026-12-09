#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
xcrun safari-web-extension-converter ./TetrisDuoExtension/Resources --project-location ./XcodeProject --app-name "Tetris Duo" --bundle-identifier com.tetrisduo.safari --swift --force --no-prompt
PROJECT="./XcodeProject/Tetris Duo"
cp ./TetrisDuoExtension/SafariWebExtensionHandler.swift "$PROJECT/Shared (Extension)/SafariWebExtensionHandler.swift"
cp ./CompanionApp/ViewController.swift "$PROJECT/Shared (App)/ViewController.swift"
for PLATFORM in macOS iOS; do
  cp ./TetrisDuoExtension/Info.plist "$PROJECT/$PLATFORM (Extension)/Info.plist"
  cp ./TetrisDuoExtension/"Tetris Duo Extension.entitlements" "$PROJECT/$PLATFORM (Extension)/Tetris Duo Extension.entitlements"
  cp ./CompanionApp/"Tetris Duo.entitlements" "$PROJECT/$PLATFORM (App)/Tetris Duo.entitlements"
done
if [[ -f "$PROJECT/Tetris Duo.xcodeproj/project.xcproj" ]]; then
  sed -i '' 's/com.tetrisduo.Tetris-Duo/com.tetrisduo.safari/g' "$PROJECT/Tetris Duo.xcodeproj/project.xcproj"
fi
if [[ -f "$PROJECT/Tetris Duo.xcodeproj/project.pbxproj" ]]; then
  sed -i '' 's/com.tetrisduo.Tetris-Duo/com.tetrisduo.safari/g' "$PROJECT/Tetris Duo.xcodeproj/project.pbxproj"
fi
open "$PROJECT/Tetris Duo.xcodeproj"
