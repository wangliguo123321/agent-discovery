import Foundation

/// Only release metadata is read. Opening the release in a browser requires a menu action.
enum SoftwareRelease {
    static let api = URL(string: "https://api.github.com/repos/wangliguo123321/agent-discovery/releases/latest")!
    static let page = "https://github.com/wangliguo123321/agent-discovery/releases"
    static let limit = 512 * 1024
    enum Result: String { case unpublished, current, available, failed }
    struct Response: Decodable {
        struct Asset: Decodable {
            let name, state, browser_download_url: String
            let digest: String?
            let size: Int
        }
        let tag_name, html_url, published_at: String
        let draft, prerelease: Bool
        let assets: [Asset]
    }

    static func parts(_ version: String) -> [Int]? {
        let fields = version.split(separator: ".", omittingEmptySubsequences: false)
        guard fields.count == 3 else { return nil }
        let numbers = fields.compactMap { field -> Int? in
            guard field.utf8.count <= 9, let n = Int(field), n >= 0, String(n) == field else { return nil }
            return n
        }
        return numbers.count == 3 ? numbers : nil
    }

    static func isNewer(_ candidate: String, than installed: String) -> Bool {
        guard let current = parts(installed), let next = parts(candidate) else { return false }
        return current.lexicographicallyPrecedes(next)
    }

    static func inspect(_ response: URLResponse, data: Data, installed: String) -> (Result, String?) {
        guard let http = response as? HTTPURLResponse, http.url == api else { return (.failed, nil) }
        if http.statusCode == 404 { return (.unpublished, nil) }
        guard http.statusCode == 200, data.count <= limit, http.mimeType == "application/json",
              let release = try? JSONDecoder().decode(Response.self, from: data),
              !release.prerelease, !release.draft, release.tag_name.first == "v",
              ISO8601DateFormatter().date(from: release.published_at) != nil,
              release.html_url == page + "/tag/" + release.tag_name else { return (.failed, nil) }
        let next = String(release.tag_name.dropFirst())
        guard parts(next) != nil, parts(installed) != nil else { return (.failed, nil) }
        guard isNewer(next, than: installed) else { return (.current, nil) }
        let filename = "Yiji-macOS.zip"
        let matches = release.assets.filter { $0.name == filename }
        guard matches.count == 1, let asset = matches.first, asset.state == "uploaded", asset.size > 0,
              let digest = asset.digest, digest.hasPrefix("sha256:"), digest.utf8.count == 71,
              digest.dropFirst(7).utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }),
              asset.browser_download_url == page + "/download/" + release.tag_name + "/" + filename
        else { return (.failed, nil) }
        return (.available, next)
    }

    private final class NoRedirect: NSObject, URLSessionTaskDelegate {
        func urlSession(_ session: URLSession, task: URLSessionTask,
                        willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                        completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
            completionHandler(nil)
        }
    }

    static func fetch(installed: String) async -> (Result, String?) {
        let config = URLSessionConfiguration.ephemeral
        config.httpCookieStorage = nil
        config.httpShouldSetCookies = false
        config.urlCache = nil
        config.urlCredentialStorage = nil
        config.timeoutIntervalForRequest = 10
        config.timeoutIntervalForResource = 20
        let session = URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
        defer { session.invalidateAndCancel() }
        var request = URLRequest(url: api)
        request.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        request.setValue("Yiji-macOS", forHTTPHeaderField: "User-Agent")
        do {
            let (bytes, response) = try await session.bytes(for: request)
            guard response.expectedContentLength <= limit else { return (.failed, nil) }
            guard (response as? HTTPURLResponse)?.statusCode == 200 else {
                return inspect(response, data: Data(), installed: installed)
            }
            var body = Data()
            for try await byte in bytes {
                guard body.count < limit else { return (.failed, nil) }
                body.append(byte)
            }
            return inspect(response, data: body, installed: installed)
        } catch {
            return (.failed, nil)
        }
    }
}

@MainActor
final class SoftwareUpdates {
    let installed: String
    private let defaults: UserDefaults
    private(set) var checking = false
    var changed: () -> Void = {}
    var enabled: Bool {
        get { defaults.bool(forKey: "SoftwareUpdatesEnabled") }
        set { defaults.set(newValue, forKey: "SoftwareUpdatesEnabled") }
    }
    var available: String? {
        guard let next = defaults.string(forKey: "SoftwareAvailableVersion"),
              SoftwareRelease.isNewer(next, than: installed) else { return nil }
        return next
    }
    var status: String {
        if checking { return "正在检查软件更新…" }
        switch defaults.string(forKey: "SoftwareResult").flatMap(SoftwareRelease.Result.init) {
        case .unpublished: return "GitHub 暂无公开正式版"
        case .current: return "已是最新版本"
        case .failed: return "检查失败，稍后可重试"
        case .available: return available == nil ? "已更新" : "发现新版本"
        case nil: return "还没有检查软件更新"
        }
    }

    init(installed: String, defaults: UserDefaults = .standard) {
        self.installed = installed
        self.defaults = defaults
    }

    func isDue(now: Date = Date()) -> Bool {
        guard enabled else { return false }
        guard let last = defaults.object(forKey: "SoftwareLastAttempt") as? Date else { return true }
        return !Calendar.current.isDate(now, inSameDayAs: last)
    }

    func check(manual: Bool = false, completion: (() -> Void)? = nil) {
        guard !checking && (manual || isDue()) else { return }
        checking = true
        defaults.set(Date(), forKey: "SoftwareLastAttempt")
        changed()
        Task {
            let (result, version) = await SoftwareRelease.fetch(installed: installed)
            defaults.set(result.rawValue, forKey: "SoftwareResult")
            if result != .failed { defaults.set(version, forKey: "SoftwareAvailableVersion") }
            checking = false
            changed()
            completion?()
        }
    }
}
