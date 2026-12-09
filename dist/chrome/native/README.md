# TETRIS DUO — Safari Web Extension

The TetrisDuoExtension/Resources folder is a complete Safari Web Extension for macOS/iOS (Safari 16.4+).

1. Run ./build-safari-xcode.sh on macOS with Xcode installed.
2. In the generated Xcode project, select a signing team if requested and press ⌘R.
3. For local unsigned builds, open Safari Settings → Developer and enable Allow unsigned extensions.
4. Open Safari Settings → Extensions and enable TETRIS DUO.

The converter command creates the native macOS/iOS wrapper. The script installs the included SafariWebExtensionHandler, Info.plist, entitlements, and companion ViewController, then opens Xcode.
