import AppKit

// .transient alone may leave a card open over another application's non-activating panel.
// Observe only mouse-down events outside this app while a card is visible. No key monitor.
@MainActor
final class PopoverWatch: NSObject {
    enum Reason {
        case outsideClick, lostKey, appDeactivated, spaceChanged, systemClose

        func shouldDismiss(promptOpen: Bool, statusPressed: Bool) -> Bool {
            // A global click belongs to a different app. NSApp.currentEvent can be stale.
            !promptOpen && (self == .outsideClick || self == .spaceChanged || !statusPressed)
        }
    }

    typealias Listen = (@escaping @MainActor () -> Void) -> (() -> Void)?
    private let listen: Listen
    private weak var window: NSWindow?
    private var generation = 0
    private var dismiss: ((Reason) -> Void)?
    private var stopListening: (() -> Void)?

    init(listen: @escaping Listen = { outside in
        guard let token = NSEvent.addGlobalMonitorForEvents(
            matching: [.leftMouseDown, .rightMouseDown, .otherMouseDown],
            handler: { _ in outside() }) else { return nil }
        return { NSEvent.removeMonitor(token) }
    }) {
        self.listen = listen
    }

    func start(window: NSWindow, dismiss: @escaping (Reason) -> Void) {
        stop()
        self.window = window
        self.dismiss = dismiss
        NotificationCenter.default.addObserver(self, selector: #selector(lostFocus),
            name: NSWindow.didResignKeyNotification, object: window)
        let current = generation
        stopListening = listen { [weak self, weak window] in
            guard let window, window === self?.window, current == self?.generation else { return }
            self?.dismiss?(.outsideClick)
        }
    }

    @objc private func lostFocus() {
        // Let AppKit finish moving focus. A sheet or the same card may have taken it back.
        let current = generation
        DispatchQueue.main.async { [weak self] in
            guard let self, current == generation, let window, !window.isKeyWindow,
                  NSApp.keyWindow?.parent !== window else { return }
            dismiss?(.lostKey)
        }
    }

    func stop() {
        // A protected interaction may veto a dismissal. Keep watching until actual close.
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
