import SafariServices
#if os(macOS)
import Cocoa

final class ViewController: NSViewController {
    @IBOutlet private weak var statusLabel: NSTextField!

    override func viewDidLoad() {
        super.viewDidLoad()
        refreshExtensionState()
    }

    private func refreshExtensionState() {
        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: "com.tetrisduo.safari.Extension") { state, error in
            DispatchQueue.main.async {
                if let error {
                    self.statusLabel?.stringValue = error.localizedDescription
                } else {
                    self.statusLabel?.stringValue = state?.isEnabled == true ? "TETRIS DUO is enabled" : "Enable TETRIS DUO in Safari Settings"
                }
            }
        }
    }

    @IBAction private func openSafariExtensionPreferences(_ sender: Any?) {
        SFSafariApplication.showPreferencesForExtension(withIdentifier: "com.tetrisduo.safari.Extension")
    }
}
#else
import UIKit

final class ViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let label = UILabel()
        label.translatesAutoresizingMaskIntoConstraints = false
        label.textColor = .systemGreen
        label.textAlignment = .center
        label.numberOfLines = 0
        label.text = "TETRIS DUO\nEnable the extension in Settings → Safari → Extensions"
        view.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            label.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            label.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24)
        ])
    }
}
#endif
