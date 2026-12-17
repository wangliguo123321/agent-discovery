// xcrun swiftc -swift-version 6 mac/Today.swift mac/SoftwareUpdates.swift mac/smoke.swift -o "$scratch/check"
// "$scratch/check" [--live] [path/to/一技之长.app/Contents/Resources/today.html]
// Isolated, no popover, menu item or clipboard. --live explicitly tests the public RSS request.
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

    @MainActor static func testReleases() async throws {
        let repo = SoftwareRelease.page
        let tag = "v0.11.0"
        let filename = "Yiji-macOS.zip"
        let url = "\(repo)/download/\(tag)/\(filename)"
        let digest = "sha256:" + String(repeating: "d", count: 64)
        let asset: [String: Any] = ["name": filename, "size": 100, "state": "uploaded",
                                    "digest": digest, "browser_download_url": url]
        let base: [String: Any] = ["tag_name": tag, "html_url": "\(repo)/tag/\(tag)", "draft": false,
                                   "prerelease": false, "published_at": "2026-12-17T00:00:00Z", "assets": [asset]]
        func inspect(_ changes: [String: Any] = [:], code: Int = 200, installed: String = "0.10.0",
                     api: URL = SoftwareRelease.api) -> (SoftwareRelease.Result, String?) {
            let body = try! JSONSerialization.data(withJSONObject: base.merging(changes) { _, new in new })
            let response = HTTPURLResponse(url: api, statusCode: code, httpVersion: "HTTP/2",
                                           headerFields: ["Content-Type": "application/json"])!
            return SoftwareRelease.inspect(response, data: body, installed: installed)
        }
        precondition(inspect() == (.available, "0.11.0"))
        precondition(inspect(installed: "0.11.0") == (.current, nil))
        precondition(inspect(installed: "1.0.0") == (.current, nil))
        precondition(inspect(code: 404) == (.unpublished, nil))
        for status in [301, 401, 403, 429, 500] { precondition(inspect(code: status) == (.failed, nil)) }
        precondition(inspect(api: URL(string: "https://example.org")!) == (.failed, nil))
        for invalid in ["0.1.2-alpha", "00.2.3", "v1.2.3", "1.2", "1.-1.0", "1.2.3.4", "1.2.3/../"] {
            precondition(SoftwareRelease.parts(invalid) == nil)
        }
        let bad: [[String: Any]] = [["prerelease": true], ["draft": true], ["published_at": ""],
            ["assets": []], ["assets": [asset, asset]], ["html_url": "https://example.org"]]
        for invalid in bad { precondition(inspect(invalid) == (.failed, nil)) }
        let badAsset: [[String: Any]] = [["digest": ""], ["size": 0], ["state": "new"], ["name": "other.zip"],
                                         ["browser_download_url": url + "?next=https://example.org"]]
        for invalid in badAsset {
            let changed = asset.merging(invalid) { _, new in new }
            precondition(inspect(["assets": [changed]]) == (.failed, nil))
        }
        let suite = "app.agent-discovery.test-" + UUID().uuidString
        let prefs = UserDefaults(suiteName: suite)!
        defer { prefs.removePersistentDomain(forName: suite) }
        let updates = SoftwareUpdates(installed: "0.10.0", defaults: prefs)
        precondition(!updates.enabled && !updates.isDue())
        updates.enabled = true
        precondition(updates.isDue())
        prefs.set(Date(), forKey: "SoftwareLastAttempt")
        precondition(!updates.isDue())
        precondition(updates.isDue(now: Calendar.current.date(byAdding: .day, value: 1, to: Date())!))
        prefs.set("0.11.0", forKey: "SoftwareAvailableVersion")
        precondition(updates.available == "0.11.0")
        precondition(SoftwareUpdates(installed: "0.11.0", defaults: prefs).available == nil)
        print("Release checks PASS")
        if CommandLine.arguments.contains("--live") {
            let (result, _) = await SoftwareRelease.fetch(installed: "0.10.0")
            print("GitHub latest", result.rawValue)
            guard result != .failed else { throw TestError.receive }
        }
    }

    @MainActor static func check() async throws {
        try await testReleases()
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
