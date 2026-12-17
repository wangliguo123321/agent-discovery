import AppKit
import Sparkle

enum SoftwareRelease {
    static let page = "https://github.com/wangliguo123321/agent-discovery/releases"
    static func build(_ version: String) -> Int? {
        let fields = version.split(separator: ".", omittingEmptySubsequences: false)
        guard fields.count == 3 else { return nil }
        var build = 0
        for field in fields {
            guard field.count <= 3, let n = Int(field), (0...999).contains(n), String(n) == field else { return nil }
            build = build * 1000 + n
        }
        return build
    }

    static func accepts(version: String, buildNumber: String, installed: String, archive: URL?) -> Bool {
        guard let current = build(installed), let next = build(version),
              next > current, String(next) == buildNumber else { return false }
        return archive?.absoluteString == page + "/download/v" + version + "/Yiji-macOS.zip"
    }
}

// A background check can advertise a version, never authorize installation.
// On click we fetch the signed feed again and require exactly the version the user saw.
@MainActor
final class SoftwareUpdates: NSObject, SPUUserDriver, SPUUpdaterDelegate {
    let installed: String
    private lazy var updater = SPUUpdater(hostBundle: .main, applicationBundle: .main, userDriver: self, delegate: self)
    private var started = false
    private var approved: String?
    private var interactive = false
    private(set) var presentingAlert = false
    private var transfer: String?
    private(set) var available: String? {
        didSet { UserDefaults.standard.set(available, forKey: "SparkleNoticeVersion") }
    }
    private(set) var status = "尚未检查"
    var changed: () -> Void = {}
    var enabled: Bool {
        get { updater.automaticallyChecksForUpdates }
        set {
            UserDefaults.standard.set(newValue, forKey: "SoftwareUpdatesEnabled")
            updater.automaticallyChecksForUpdates = newValue
            if !newValue && approved == nil { available = nil; changed() }
        }
    }
    var busy: Bool { approved != nil || interactive || updater.sessionInProgress }
    var progress: String? { transfer }

    init(installed: String) { self.installed = installed }

    func start(optIn: Bool) {
        let defaults = UserDefaults.standard
        if optIn { defaults.set(true, forKey: "SoftwareUpdatesEnabled") }
        updater.automaticallyChecksForUpdates = defaults.bool(forKey: "SoftwareUpdatesEnabled")
        updater.sendsSystemProfile = false
        do {
            try updater.start()
            started = true
            // A cached badge can only start a fresh check. Never persist installation consent.
            if enabled, let next = defaults.string(forKey: "SparkleNoticeVersion"),
               let n = SoftwareRelease.build(next), let current = SoftwareRelease.build(installed), n > current {
                available = next
                status = "发现 v" + next
            } else {
                available = nil
            }
        } catch {
            report(error)
        }
    }

    func feedURLString(for updater: SPUUpdater) -> String? {
        SoftwareRelease.page + "/latest/download/appcast.xml"
    }

    func check() {
        guard started, !busy else { return }
        interactive = true
        updater.checkForUpdates()
    }

    func install(_ version: String) {
        guard started, !busy, available == version else { return }
        approved = version
        interactive = true
        available = nil
        transfer = "正在核对 v" + version
        changed()
        updater.checkForUpdates()
    }

    private func reset(_ message: String) {
        approved = nil
        interactive = false
        transfer = nil
        status = message
        changed()
    }

    private func present(_ alert: NSAlert) -> NSApplication.ModalResponse {
        // Activating the app can move focus before runModal sets NSApp.modalWindow.
        presentingAlert = true
        defer { presentingAlert = false }
        NSApp.activate(ignoringOtherApps: true)
        return alert.runModal()
    }

    private func notice(_ title: String, _ message: String) {
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = message
        alert.addButton(withTitle: "知道了")
        _ = present(alert)
    }

    private func report(_ error: Error) {
        let e = error as NSError
        let message = approved == nil ? "检查失败" : "更新未完成"
        let notify = interactive
        available = nil
        FileHandle.standardError.write(Data("Sparkle: \(e.domain) \(e.code) \(e.localizedDescription)\n".utf8))
        reset(message + "，可重试")
        if notify {
            let reason: String
            if e.domain == "Yiji" {
                reason = e.localizedDescription
            } else if e.domain == SUSparkleErrorDomain && [3001, 3002, 4005, 4009].contains(e.code) {
                reason = "安装包未能通过验证或安装，已停止本次更新。"
            } else {
                reason = "暂时无法完成更新，请检查网络和应用所在目录的写入权限。"
            }
            notice(message, reason + "\n可稍后右键「一技」重新检查。（\(e.code)）")
        }
    }

    func show(_ request: SPUUpdatePermissionRequest, reply: @escaping (SUUpdatePermissionResponse) -> Void) {
        reply(SUUpdatePermissionResponse(automaticUpdateChecks: enabled, sendSystemProfile: false))
    }
    func showUserInitiatedUpdateCheck(cancellation: @escaping () -> Void) {
        status = "正在检查…"
        changed()
    }

    func showUpdateFound(with item: SUAppcastItem, state: SPUUserUpdateState,
                         reply: @escaping (SPUUserUpdateChoice) -> Void) {
        let version = item.displayVersionString
        guard item.signingValidationStatus == .succeeded, !item.isInformationOnlyUpdate,
              SoftwareRelease.accepts(version: version, buildNumber: item.versionString,
                                      installed: installed, archive: item.fileURL) else {
            report(NSError(domain: "Yiji", code: 1, userInfo: [NSLocalizedDescriptionKey: "更新签名、版本或来源不匹配。"]))
            reply(state.stage == .installing ? .skip : .dismiss)
            return
        }
        if approved == version {
            reply(.install)
            return
        }
        let requested = interactive
        let moved = approved != nil
        available = (requested || enabled) ? version : nil
        reset("发现 v" + version)
        if requested && !moved {
            let alert = NSAlert()
            alert.messageText = "一技之长 v" + version + " 可用"
            alert.informativeText = "当前是 v" + installed + "。将自动下载、验证并重新打开菜单栏应用。"
            alert.addButton(withTitle: "安装并重启")
            alert.addButton(withTitle: "稍后")
            if present(alert) == .alertFirstButtonReturn {
                approved = version
                available = nil
                interactive = true
                reply(.install)
                return
            }
        }
        reply(state.stage == .installing ? .skip : .dismiss)
        if moved { notice("发布版本已变化", "请确认新版本后再安装。") }
    }

    func showUpdateNotFoundWithError(_ error: Error, acknowledgement: @escaping () -> Void) {
        let notify = interactive
        available = nil
        reset("没有适用的更新")
        if notify { notice(status, "一技之长 v" + installed) }
        acknowledgement()
    }
    func showUpdaterError(_ error: Error, acknowledgement: @escaping () -> Void) {
        report(error)
        acknowledgement()
    }
    func updater(_ updater: SPUUpdater, didFinishUpdateCycleFor updateCheck: SPUUpdateCheck, error: Error?) {
        if let error {
            if (error as NSError).domain == SUSparkleErrorDomain && (error as NSError).code == 1001 { // Sparkle SUNoUpdateError
                available = nil
                reset("没有适用的更新")
            } else if !status.contains("失败") && !status.contains("未完成") {
                report(error)
            }
        }
        if approved != nil || interactive { reset("更新已取消") }
        changed()
    }

    private func progress(_ label: String) {
        transfer = label
        changed()
    }
    private var received: UInt64 = 0
    private var expected: UInt64 = 0
    func showDownloadInitiated(cancellation: @escaping () -> Void) {
        received = 0
        expected = 0
        progress("正在下载…")
    }
    func showDownloadDidReceiveExpectedContentLength(_ length: UInt64) { expected = length }
    func showDownloadDidReceiveData(ofLength length: UInt64) {
        received &+= length
        guard expected > 0 else { return }
        let percent = Int(min(100, Double(received) * 100 / Double(expected)))
        let label = "正在下载 \(percent)%"
        if transfer != label { progress(label) }
    }
    func showDownloadDidStartExtractingUpdate() { progress("正在验证并解压…") }
    func showReady(toInstallAndRelaunch reply: @escaping (SPUUserUpdateChoice) -> Void) {
        guard approved != nil else { reply(.skip); return }
        progress("正在重启一技之长…")
        reply(.install)
    }
    func showInstallingUpdate(withApplicationTerminated applicationTerminated: Bool,
                              retryTerminatingApplication: @escaping () -> Void) {
        progress("正在安装…")
    }
    func showUpdateInstalledAndRelaunched(_ relaunched: Bool, acknowledgement: @escaping () -> Void) {
        reset("安装完成")
        acknowledgement()
    }
    func dismissUpdateInstallation() { reset(status) }
    func showExtractionReceivedProgress(_ progress: Double) {}
    func showUpdateReleaseNotes(with downloadData: SPUDownloadData) {}
    func showUpdateReleaseNotesFailedToDownloadWithError(_ error: Error) {}
}
