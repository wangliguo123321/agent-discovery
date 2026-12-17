import AppKit
import ServiceManagement

@MainActor
final class LoginItem: NSObject {
    // Read this during applicationDidFinishLaunching, while the open event is current.
    static var launchedAtLogin: Bool {
        guard let event = NSAppleEventManager.shared().currentAppleEvent,
              event.eventID == kAEOpenApplication else { return false }
        return event.paramDescriptor(forKeyword: keyAEPropData)?.enumCodeValue == keyAELaunchedAsLogInItem
    }

    // Keep macOS as the source of truth across upgrades and changes in System Settings.
    // Never register on a normal launch, even if an earlier version was enabled.
    func configure() {
        if CommandLine.arguments.contains("--enable-login-item") {
            setEnabled(true, interactive: false)
        }
        let status: String
        switch SMAppService.mainApp.status {
        case .enabled: status = "enabled"
        case .requiresApproval: status = "requires-approval"
        case .notRegistered: status = "not-registered"
        case .notFound: status = "not-found"
        @unknown default: status = "unknown"
        }
        FileHandle.standardError.write(Data("login-item=\(status)\n".utf8))
    }

    func menuItem() -> NSMenuItem {
        let status = SMAppService.mainApp.status
        let needsApproval = status == .requiresApproval
        let item = NSMenuItem(
            title: needsApproval ? "登录时自动启动 · 前往系统设置允许…" : "登录时自动启动",
            action: needsApproval ? #selector(openSettings) : #selector(toggle(_:)),
            keyEquivalent: ""
        )
        item.target = self
        item.state = status == .enabled ? .on : .off
        item.toolTip = "登录这台 Mac 时在菜单栏启动一技之长，不自动展开卡片。"
        return item
    }

    @objc private func openSettings() {
        SMAppService.openSystemSettingsLoginItems()
    }

    @objc private func toggle(_ item: NSMenuItem) {
        setEnabled(item.state != .on, interactive: true)
    }

    private func setEnabled(_ enabled: Bool, interactive: Bool) {
        let service = SMAppService.mainApp
        let desired: SMAppService.Status = enabled ? .enabled : .notRegistered
        guard service.status != desired else { return }

        var failure: NSError?
        do {
            if !enabled {
                try service.unregister()
            } else if service.status != .requiresApproval {
                try service.register()
            }
        } catch {
            failure = error as NSError
        }

        let current = service.status
        guard current != desired else { return }
        if let failure {
            FileHandle.standardError.write(Data("login-item-error=\(failure.domain) \(failure.code)\n".utf8))
        }
        guard interactive else { return }
        let alert = NSAlert()
        alert.messageText = enabled ? "登录时自动启动尚未开启" : "未能关闭登录时自动启动"
        if current == .requiresApproval {
            alert.informativeText = "请在系统设置的登录项中允许「一技之长」。"
        } else {
            alert.informativeText = failure?.localizedDescription ?? "请在系统设置中检查「一技之长」的登录项。"
        }
        alert.addButton(withTitle: "打开登录项")
        alert.addButton(withTitle: "稍后")
        if alert.runModal() == .alertFirstButtonReturn { openSettings() }
    }
}
