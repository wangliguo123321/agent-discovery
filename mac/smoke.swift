import AppKit
import WebKit

@main
struct Smoke {
    @MainActor static func main() {
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)
        Task { @MainActor in
            do {
                try await check()
                print("PASS")
                exit(0)
            } catch {
                print("FAIL", error)
                exit(1)
            }
        }
        app.run()
    }

    enum TestError: Error { case load, invalidBridge, receive, render }

    // Exercise observer lifetime separately from macOS event delivery.
    @MainActor static func checkFocus() async {
        let card = NSPanel(), other = NSPanel()
        var outside: (@MainActor () -> Void)?
        var active = 0, dismissals = 0
        var prompt = false, pressingStatus = false
        let watch = PopoverWatch { handler in
            outside = handler
            active += 1
            return { active -= 1 }
        }
        func start(_ window: NSWindow) {
            watch.start(window: window) { reason in
                guard reason.shouldDismiss(promptOpen: prompt, statusPressed: pressingStatus) else { return }
                dismissals += 1
                watch.stop() // MenuApp stops in popoverWillClose.
            }
            precondition(active == 1)
        }
        func resign(_ window: NSWindow) {
            NotificationCenter.default.post(name: NSWindow.didResignKeyNotification, object: window)
        }
        func settle() async {
            await withCheckedContinuation { continuation in
                DispatchQueue.main.async { continuation.resume() }
            }
        }
        for reason in [PopoverWatch.Reason.outsideClick, .lostKey, .systemClose, .spaceChanged, .appDeactivated] {
            precondition(!reason.shouldDismiss(promptOpen: true, statusPressed: false))
            precondition(reason.shouldDismiss(promptOpen: false, statusPressed: false))
        }
        precondition(!PopoverWatch.Reason.systemClose.shouldDismiss(promptOpen: false, statusPressed: true))
        start(card)
        let stale = outside
        resign(card)
        start(card)
        await settle()
        stale?()
        precondition(dismissals == 0)
        start(other)
        stale?()
        resign(card)
        await settle()
        precondition(dismissals == 0)
        resign(other)
        await settle()
        precondition(dismissals == 1 && active == 0)
        outside?()
        start(card)
        prompt = true
        resign(card)
        outside?()
        await settle()
        precondition(dismissals == 1 && active == 1)
        prompt = false
        pressingStatus = true
        resign(card)
        await settle()
        precondition(dismissals == 1 && active == 1)
        // A real global click still counts even if the app's last event was on the status item.
        outside?()
        pressingStatus = false
        outside?()
        resign(card)
        await settle()
        precondition(dismissals == 2 && active == 0)
        start(card)
        watch.stop()
        watch.stop()
        resign(card)
        outside?()
        await settle()
        precondition(dismissals == 2 && active == 0)
        let noMonitor = PopoverWatch { _ in nil }
        noMonitor.start(window: card) { _ in dismissals += 1 }
        resign(card)
        await settle()
        noMonitor.stop()
        precondition(dismissals == 3)
        print("Card focus, protected alerts, status press and outside-click callbacks PASS")
    }

    @MainActor static func check() async throws {
        await checkFocus()
        let version = "0.11.0"
        let url = SoftwareRelease.page + "/download/v0.11.0/Yiji-macOS.zip"
        func accept(_ archive: String, _ installed: String = "0.10.0", _ build: String = "11000") -> Bool {
            SoftwareRelease.accepts(version: version, buildNumber: build, installed: installed,
                                    archive: URL(string: archive))
        }
        precondition(accept(url))
        precondition(!accept(url, version) && !accept(url, "0.12.1"))
        precondition(!accept(url, "0.10.0", "11001"))
        precondition(!accept(url + "?other") && !accept(url.replacingOccurrences(of: "github.com", with: "example.org")))
        precondition(!accept(url.replacingOccurrences(of: "v0.11.0", with: "v0.12.0")))
        for invalid in ["0.1.2-alpha", "00.2.3", "v1.2.3", "1.2", "1.-1.0", "1.2.3.4", "1.2.3/../", "1.1000.0"] {
            precondition(SoftwareRelease.build(invalid) == nil)
        }
        print("Update version and archive checks PASS")
        let driver = SoftwareUpdates(installed: version)
        driver.showDownloadInitiated(cancellation: {})
        driver.showDownloadDidReceiveExpectedContentLength(100)
        driver.showDownloadDidReceiveData(ofLength: 50)
        precondition(driver.progress == "正在下载 50%")
        driver.showDownloadDidStartExtractingUpdate()
        precondition(driver.progress == "正在验证并解压…")
        var rejected = false
        driver.showReady(toInstallAndRelaunch: { rejected = $0 == .skip })
        precondition(rejected)
        driver.dismissUpdateInstallation()
        precondition(driver.progress == nil)
        print("Update progress and missing approval rejection PASS")
        for (text, expected) in [
            ("https://learn.chatgpt.com/docs/features/skydive", true),
            ("https://openai.com/index/meet-skydive/", true),
            ("https://developers.openai.com/plugins/build/plugins", true),
            ("https://developers.openai.com/plugins/build/plugins?x=y", false),
            ("https://learn.chatgpt.com/zh-Hans/use-cases/use-your-computer-with-codex", true),
            ("https://learn.chatgpt.com/zh-Hans/use-cases/other", false),
            ("https://learn.chatgpt.com.attacker.invalid/docs/", false),
            ("https://learn.chatgpt.com/docs/%2e%2e/login", false),
            ("https://example.org@openai.com/index/foo", false),
            ("https://openai.com:8888/index/foo", false),
            ("file:///docs/foo", false),
            ("javascript:alert(1)", false)
        ] {
            precondition(DailyPage.allowsLink(URL(string: text)!) == expected)
        }
        for (status, size, type, acceptable) in [
            (200, 1024, "application/xml", true),
            (200, DailyFeed.limit + 1, "application/xml", false),
            (200, 100, "text/html", false),
            (302, 100, "application/xml", false)
        ] {
            let response = HTTPURLResponse(url: DailyFeed.url, statusCode: status, httpVersion: "HTTP/2",
                                           headerFields: ["Content-Length": String(size), "Content-Type": type])!
            precondition(DailyFeed.accepts(response) == acceptable)
        }
        let temp = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: temp, withIntermediateDirectories: false)
        defer { try? FileManager.default.removeItem(at: temp) }
        let file = temp.appendingPathComponent("模拟卡片.html")
        try """
        <!doctype html><html><head><meta charset="utf-8"></head><body>
        <script>
        const post = m=>window.webkit.messageHandlers.daily.postMessage(m)
        let auto = false
        window.enableContentUpdates = () => { auto = true }
        window.contentUpdateStatus = () => ({enabled:auto,last:'2026-12-17',failed:false})
        window.dailyOpened = () => {
            post('unread')
            post({copy:'x'.repeat(2001)})
            post({copy:'通过'})
            post('read')
        }
        window.receiveDaily = xml => post({copy:xml.includes('<rss') ? "RSS" : "ERR"})
        </script></body></html>
        """.write(to: file, atomically: true, encoding: .utf8)
        let page = DailyPage(file: file, store: .nonPersistent())
        var signals: [String] = []
        page.onBadge = { signals.append($0 ? "show" : "hide") }
        page.onCopy = { signals.append($0) }
        var contentStatus: (Bool, String?, Bool)?
        page.onContentStatus = { contentStatus = ($0, $1, $2) }
        page.load(enableContentUpdates: true)
        for _ in 0..<100 where !page.ready { try await Task.sleep(for: .milliseconds(100)) }
        guard page.ready else { throw TestError.load }
        page.opened()
        for _ in 0..<20 where signals.count < 3 { try await Task.sleep(for: .milliseconds(100)) }
        guard let state = contentStatus, state.0, state.1 == "2026-12-17", !state.2 else {
            throw TestError.invalidBridge
        }
        print("Received", signals)
        guard signals == ["show", "通过", "hide"] else { throw TestError.invalidBridge }
        if CommandLine.arguments.contains("--live") {
            _ = try await page.web.evaluateJavaScript("void post('refresh')")
            for _ in 0..<300 where signals.count < 4 { try await Task.sleep(for: .milliseconds(100)) }
            print("Received", signals.last ?? "-")
            guard signals.last == "RSS" else { throw TestError.receive }
        }

        if let path = CommandLine.arguments.dropFirst().first(where: { $0.hasSuffix("today.html") }) {
            let actual = DailyPage(file: URL(fileURLWithPath: path), store: .nonPersistent())
            var badge: Bool?, copySize = 0, didQuit = false
            var lastStatus: (Bool, String?, Bool)?
            actual.onContentStatus = { lastStatus = ($0, $1, $2) }
            actual.onBadge = { badge = $0 }
            actual.onCopy = { copySize = $0.count }
            actual.onQuit = { didQuit = true }
            actual.load()
            for _ in 0..<100 where !actual.ready { try await Task.sleep(for: .milliseconds(100)) }
            actual.opened()
            try await Task.sleep(for: .milliseconds(400))
            let check = "typeof window.dailyOpened === 'function' && typeof window.receiveDaily === 'function' && document.body.innerText.length > 40 && document.body.scrollWidth <= 390"
            print((try await actual.web.evaluateJavaScript("document.body.innerText.slice(0, 160)")) as? String ?? "")
            guard try await actual.web.evaluateJavaScript(check) as? Bool == true,
                  badge == true else { throw TestError.render }
            let flow = """
            (() => {
                const click = id => document.querySelector('[data-day=' + id + ']').click()
                if (document.querySelector('[data-day=demo]')) {
                    click('demo')
                    click('demo')
                    if (!document.querySelector('[data-stage="2"]')) return false
                }
                click('lesson')
                click('copy')
                click('back')
                click('settings')
                const auto = document.querySelector('input[type=checkbox]')
                if (!auto || auto.checked) return false
                click('quit')
                return true
            })()
            """
            guard try await actual.web.evaluateJavaScript(flow) as? Bool == true else { throw TestError.render }
            try await Task.sleep(for: .milliseconds(100))
            guard badge == false, copySize > 0, didQuit else { throw TestError.invalidBridge }
            if CommandLine.arguments.contains("--live") {
                guard let previous = lastStatus, !previous.0, previous.1 == nil, !previous.2 else {
                    throw TestError.invalidBridge
                }
                _ = try await actual.web.evaluateJavaScript("void window.enableContentUpdates()")
                for _ in 0..<300 {
                    let status = "document.querySelector('[role=status]')?.innerText || ''"
                    let text = try await actual.web.evaluateJavaScript(status) as? String ?? ""
                    if text.contains("上次同步"), let status = lastStatus, status.0, let stamp = status.1,
                       text.contains(stamp), !status.2 {
                        print(text)
                        return
                    }
                    if text.contains("未能同步") { throw TestError.receive }
                    try await Task.sleep(for: .milliseconds(100))
                }
                throw TestError.receive
            }
        }
    }
}
