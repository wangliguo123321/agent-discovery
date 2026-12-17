import AppKit

// .transient alone may leave a card open over another application's non-activating panel.
// Observe only mouse-down events outside this app while a card is visible. No key monitor.
@MainActor
final class PopoverWatch: NSObject {
    typealias Listen = (@escaping @MainActor () -> Void) -> (() -> Void)?
    private let listen: Listen
    private weak var window: NSWindow?
    private var generation = 0
    private var dismiss: (() -> Void)?
    private var stopListening: (() -> Void)?

    init(listen: @escaping Listen = { outside in
        guard let token = NSEvent.addGlobalMonitorForEvents(
            matching: [.leftMouseDown, .rightMouseDown, .otherMouseDown],
            handler: { _ in outside() }) else { return nil }
        return { NSEvent.removeMonitor(token) }
    }) {
        self.listen = listen
    }

    func start(window: NSWindow, dismiss: @escaping () -> Void) {
        stop()
        self.window = window
        self.dismiss = dismiss
        NotificationCenter.default.addObserver(self, selector: #selector(lostFocus),
            name: NSWindow.didResignKeyNotification, object: window)
        let current = generation
        stopListening = listen { [weak self, weak window] in
            guard let window, window === self?.window, current == self?.generation else { return }
            self?.lostFocus()
        }
    }

    @objc private func lostFocus() {
        guard let dismiss else { return }
        stop()
        dismiss()
    }

    func stop() {
        generation &+= 1
        dismiss = nil
        stopListening?()
        stopListening = nil
        if let window {
            NotificationCenter.default.removeObserver(self, name: NSWindow.didResignKeyNotification, object: window)
        }
        window = nil
    }
}
