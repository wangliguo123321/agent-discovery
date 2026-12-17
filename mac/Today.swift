import AppKit
import WebKit

// Only this code can fetch an update. The card never supplies a URL, headers or a body.
final class DailyFeed: NSObject, URLSessionDataDelegate, @unchecked Sendable {
    static let url = URL(string: "https://learn.chatgpt.com/docs/changelog/rss.xml")!
    static let limit = 8 * 1024 * 1024
    // One delegate per request. All callbacks run on the session's serial delegate queue.
    private var data = Data()
    private let completion: @MainActor @Sendable (String) -> Void

    init(completion: @escaping @MainActor @Sendable (String) -> Void) {
        self.completion = completion
    }

    func start() {
        let config = URLSessionConfiguration.ephemeral
        config.httpCookieStorage = nil
        config.httpShouldSetCookies = false
        config.urlCache = nil
        config.urlCredentialStorage = nil
        config.timeoutIntervalForRequest = 10
        config.timeoutIntervalForResource = 25
        let session = URLSession(configuration: config, delegate: self, delegateQueue: nil)
        session.dataTask(with: Self.url).resume()
        session.finishTasksAndInvalidate()
    }

    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }

    static func accepts(_ response: URLResponse) -> Bool {
        guard let http = response as? HTTPURLResponse, http.url == url, http.statusCode == 200,
              ["application/xml", "application/rss+xml", "text/xml"].contains(http.mimeType ?? "")
        else { return false }
        return http.expectedContentLength <= limit
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask,
                    didReceive response: URLResponse,
                    completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) {
        completionHandler(Self.accepts(response) ? .allow : .cancel)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive chunk: Data) {
        guard chunk.count <= Self.limit - data.count else { dataTask.cancel(); return }
        data.append(chunk)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        let xml = error == nil ? (String(data: data, encoding: .utf8) ?? "") : ""
        DispatchQueue.main.async { self.completion(xml) }
    }
}

@MainActor
final class DailyPage: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    let web: WKWebView
    private let file: URL
    private var loadingFeed = false
    private var pendingOpen = false
    private var enableAtLoad = false
    var onContentStatus: ((Bool, String?, Bool) -> Void)?
    private(set) var ready = false
    var onBadge: (Bool) -> Void = { _ in }
    var onQuit: () -> Void = {}
    var onCopy: (String) -> Void = { _ in }

    init(file: URL, store: WKWebsiteDataStore) {
        self.file = file
        let config = WKWebViewConfiguration()
        config.websiteDataStore = store
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 590), configuration: config)
        super.init()
        web.navigationDelegate = self
        config.userContentController.add(self, name: "daily")
    }

    func load(enableContentUpdates: Bool = false) {
        enableAtLoad = enableContentUpdates
        ready = false
        web.loadFileURL(file, allowingReadAccessTo: file)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        if enableAtLoad {
            enableAtLoad = false
            web.evaluateJavaScript("void window.enableContentUpdates?.()", completionHandler: nil)
        }
        reportStatus()
        if pendingOpen { opened() }
    }

    private func reportStatus() {
        guard ready, let update = onContentStatus else { return }
        web.evaluateJavaScript("window.contentUpdateStatus?.()") { result, _ in
            guard let status = result as? [String: Any], let enabled = status["enabled"] as? Bool,
                  let failed = status["failed"] as? Bool else { return }
            let last = (status["last"] as? String).flatMap {
                $0.range(of: #"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"#, options: .regularExpression) != nil ? $0 : nil
            }
            update(enabled, last, failed)
        }
    }

    func opened() {
        guard ready else { pendingOpen = true; return }
        pendingOpen = false
        web.evaluateJavaScript("void window.dailyOpened?.()", completionHandler: nil)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        load()
    }

    static func allowsLink(_ url: URL) -> Bool {
        guard let link = URLComponents(url: url, resolvingAgainstBaseURL: false),
              link.scheme == "https", link.port == nil, link.user == nil, link.password == nil,
              !link.percentEncodedPath.contains("%"), !link.path.contains(".."),
              !link.path.contains("//"), !link.path.contains("\\")
        else { return false }
        // Two handbook entries use official URLs outside the normal documentation paths.
        if ["https://developers.openai.com/plugins/build/plugins",
            "https://learn.chatgpt.com/zh-Hans/use-cases/use-your-computer-with-codex"]
            .contains(url.absoluteString) { return true }
        return (link.host == "learn.chatgpt.com" && link.path.hasPrefix("/docs/")) ||
               (link.host == "openai.com" && link.path.hasPrefix("/index/"))
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if action.targetFrame?.isMainFrame == true && url.isFileURL && url.path == file.path {
            return .allow
        }
        if action.sourceFrame.isMainFrame && action.navigationType == .linkActivated && Self.allowsLink(url) {
            NSWorkspace.shared.open(url)
        }
        return .cancel
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let url = message.frameInfo.request.url,
              url.isFileURL, url.path == file.path else { return }
        if let dictionary = message.body as? [String: String], let text = dictionary["copy"],
           dictionary.count == 1, !text.isEmpty, text.utf8.count <= 8000, text.count <= 2000 {
            onCopy(text)
            return
        }
        switch message.body as? String {
        case "read": onBadge(false); reportStatus()
        case "unread": onBadge(true); reportStatus()
        case "quit": onQuit()
        case "refresh" where !loadingFeed:
            loadingFeed = true
            DailyFeed { [weak self] xml in
                self?.loadingFeed = false
                // Treat the response as plain data, never as executable JavaScript.
                self?.web.callAsyncJavaScript("window.receiveDaily(xml)", arguments: ["xml": xml],
                                              in: nil, in: .page, completionHandler: nil)
            }.start()
        default: break
        }
    }
}
