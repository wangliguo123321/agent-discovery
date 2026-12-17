import AppKit
import WebKit

@MainActor
final class MenuApp: NSObject, NSApplicationDelegate, NSPopoverDelegate {
    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    private let popover = NSPopover()
    private let focusWatch = PopoverWatch()
    private let software = SoftwareUpdates(installed: Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as! String)
    private let loginItem = LoginItem()
    private lazy var installButton = NSButton(title: "", target: self, action: #selector(installUpdate(_:)))
    private var unread = false
    private let page = DailyPage(file: Bundle.main.url(forResource: "today", withExtension: "html")!,
                                 store: .default())

    func applicationDidFinishLaunching(_ notification: Notification) {
        let atLogin = LoginItem.launchedAtLogin
        loginItem.configure()
        item.button?.target = self
        item.button?.action = #selector(toggle)
        item.button?.sendAction(on: [.leftMouseUp, .rightMouseUp])
        let initialOptIn = CommandLine.arguments.contains("--enable-update-checks")
        software.start(optIn: initialOptIn)
        software.changed = { [weak self] in self?.refreshTitle() }
        refreshTitle()
        let card = NSViewController()
        // Keep the installation action in AppKit, out of the HTML message bridge.
        let stack = NSStackView(views: [installButton, page.web])
        stack.orientation = .vertical
        stack.spacing = 0
        stack.alignment = .centerX
        page.web.widthAnchor.constraint(equalTo: stack.widthAnchor).isActive = true
        installButton.bezelStyle = .rounded
        installButton.contentTintColor = .systemBlue
        installButton.setContentHuggingPriority(.required, for: .vertical)
        installButton.setContentCompressionResistancePriority(.required, for: .vertical)
        card.view = stack
        popover.behavior = .transient
        popover.animates = false
        popover.delegate = self
        popover.contentViewController = card
        page.onBadge = { [weak self] value in
            self?.unread = value
            self?.refreshTitle()
        }
        page.onContentStatus = { enabled, last, failed in
            UserDefaults.standard.set(enabled, forKey: "ContentUpdatesEnabled")
            UserDefaults.standard.set(last, forKey: "ContentLastSync")
            UserDefaults.standard.set(failed, forKey: "ContentSyncFailed")
        }
        page.onQuit = { NSApp.terminate(nil) }
        page.onCopy = { text in
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(text, forType: .string)
        }
        page.load(enableContentUpdates: initialOptIn)
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(activated(_:)),
            name: NSWorkspace.didActivateApplicationNotification, object: nil)
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(spaceChanged),
            name: NSWorkspace.activeSpaceDidChangeNotification, object: nil)
        if !atLogin { show() }
    }

    // No polling, no window / document access and no app identifiers passed to the page.
    @objc private func activated(_ notification: Notification) {
        guard let app = notification.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication,
              app.processIdentifier != ProcessInfo.processInfo.processIdentifier else { return }
        dismissIfNeeded(.appDeactivated)
        guard let id = app.bundleIdentifier, ["com.openai.codex", "com.openai.chat"].contains(id) else { return }
        page.opened()
    }

    func popoverDidShow(_ notification: Notification) {
        if let window = popover.contentViewController?.view.window {
            focusWatch.start(window: window) { [weak self] reason in self?.dismissIfNeeded(reason) }
        }
    }

    func popoverWillClose(_ notification: Notification) { focusWatch.stop() }
    func applicationWillTerminate(_ notification: Notification) { focusWatch.stop() }

    private func dismissCard() {
        if popover.isShown { popover.close() }
    }

    private var promptOpen: Bool {
        software.presentingAlert || NSApp.modalWindow != nil ||
            popover.contentViewController?.view.window?.attachedSheet != nil
    }

    private func dismissIfNeeded(_ reason: PopoverWatch.Reason) {
        guard popover.isShown, reason.shouldDismiss(promptOpen: promptOpen, statusPressed: isStatusPress) else { return }
        dismissCard()
    }
    @objc private func spaceChanged() { dismissIfNeeded(.spaceChanged) }
    func applicationDidResignActive(_ notification: Notification) { dismissIfNeeded(.appDeactivated) }

    private var isStatusPress: Bool {
        guard let button = item.button, let event = NSApp.currentEvent,
              event.type == .leftMouseDown || event.type == .rightMouseDown,
              event.window === button.window else { return false }
        return button.bounds.contains(button.convert(event.locationInWindow, from: nil))
    }

    func popoverShouldClose(_ popover: NSPopover) -> Bool {
        PopoverWatch.Reason.systemClose.shouldDismiss(promptOpen: promptOpen, statusPressed: isStatusPress)
    }

    private func refreshTitle() {
        guard let button = item.button else { return }
        let title = NSMutableAttributedString(string: "一技")
        title.append(NSAttributedString(string: " ●", attributes: [
            .font: NSFont.systemFont(ofSize: 9),
            .baselineOffset: 1.5,
            .foregroundColor: unread ? NSColor.systemBlue : NSColor.clear
        ]))
        let next = software.available
        installButton.isHidden = next == nil && software.progress == nil
        installButton.isEnabled = next != nil && !software.busy
        installButton.identifier = next.map { NSUserInterfaceItemIdentifier($0) }
        installButton.title = software.progress ?? next.map { "安装 v" + $0 + " 并重启一技之长" } ?? ""
        if let transfer = software.progress {
            title.append(NSAttributedString(string: " " + transfer))
            button.toolTip = transfer
        } else if let next {
            title.append(NSAttributedString(string: "新版本", attributes: [.foregroundColor: NSColor.systemOrange]))
            button.toolTip = "一技之长 v\(next) 可用，点开安装更新"
        } else {
            button.toolTip = unread ? "一技之长 · 有新内容" : "一技之长 · 查看今日卡片"
        }
        button.attributedTitle = title
        button.setAccessibilityLabel(button.toolTip)
    }

    @objc private func show() {
        guard !promptOpen, let button = item.button else { return }
        let maxHeight = (button.window?.screen?.visibleFrame.height ?? 650) - 42
        popover.contentSize = NSSize(width: 390, height: max(260, min(590, maxHeight)))
        popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
        page.opened()
    }

    @objc private func toggleAutoCheck() {
        software.enabled.toggle()
    }

    @objc private func viewRelease() {
        guard let version = software.available,
              let url = URL(string: SoftwareRelease.page + "/tag/v" + version) else { return }
        NSWorkspace.shared.open(url)
    }

    @objc private func checkSoftware() { software.check() }

    @objc private func installUpdate(_ sender: NSObject) {
        let version = (sender as? NSMenuItem)?.representedObject as? String
            ?? (sender as? NSButton)?.identifier?.rawValue
        guard let version else { return }
        software.install(version)
    }

    @objc private func toggle() {
        guard !promptOpen else { return }
        if NSApp.currentEvent?.type == .rightMouseUp || NSApp.currentEvent?.modifierFlags.contains(.control) == true {
            dismissCard()
            let menu = NSMenu()
            menu.addItem(withTitle: "打开今日卡片", action: #selector(show), keyEquivalent: "").target = self
            menu.addItem(.separator())
            menu.addItem(withTitle: "v\(software.installed) · " + software.status, action: nil, keyEquivalent: "")
            if let next = software.available {
                let install = menu.addItem(withTitle: "安装 v\(next) 并重启一技之长",
                                           action: software.busy ? nil : #selector(installUpdate(_:)), keyEquivalent: "")
                install.representedObject = next
                install.target = self
                menu.addItem(withTitle: "查看 v\(next) 发布页 ↗", action: #selector(viewRelease), keyEquivalent: "").target = self
            }
            menu.addItem(withTitle: "检查软件更新…", action: software.busy ? nil : #selector(checkSoftware), keyEquivalent: "").target = self
            let auto = menu.addItem(withTitle: "自动检查 GitHub 软件更新", action: #selector(toggleAutoCheck), keyEquivalent: "")
            auto.target = self
            auto.state = software.enabled ? .on : .off
            menu.addItem(.separator())
            menu.addItem(loginItem.menuItem())
            menu.addItem(withTitle: "退出一技之长", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
            item.menu = menu
            item.button?.performClick(nil)
            item.menu = nil
        } else if popover.isShown {
            dismissCard()
        } else {
            show()
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        show()
        return true
    }
}

let app = NSApplication.shared
let delegate = MenuApp()
app.setActivationPolicy(.accessory)
app.delegate = delegate
app.run()
