import SafariServices

final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    func beginRequest(with context: NSExtensionContext) {
        guard let item = context.inputItems.first as? NSExtensionItem else {
            context.cancelRequest(withError: NSError(domain: "TetrisDuo", code: 1))
            return
        }
        let message = item.userInfo?[SFExtensionMessageKey] as? [String: Any]
        if #available(macOS 14.0, iOS 17.0, *) {
            let profile = message?["profile"] as? String ?? "default"
            NSLog("TETRIS DUO message for profile %@", profile)
        }
        let response = NSExtensionItem()
        response.userInfo = [SFExtensionMessageKey: [
            "status": "ready",
            "received": message ?? [:]
        ]]
        context.completeRequest(returningItems: [response])
    }
}
