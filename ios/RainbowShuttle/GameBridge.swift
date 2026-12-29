import UIKit
import WebKit

@MainActor
final class GameBridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    static let channel = "rainbowBoarding"
    private enum Signal: String { case seat, full, test }
    private let seat = UIImpactFeedbackGenerator(style: .light)
    private let full = UIImpactFeedbackGenerator(style: .medium)
    private var previous: TimeInterval = -.infinity
    private let entry = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web")
    private weak var game: WKWebView?
    #if DEBUG && targetEnvironment(simulator)
    let check = SimulatorCheck()
    #endif

    func open(in view: WKWebView) {
        game = view
        guard let entry else {
            showFailure(in: view)
            return
        }
        view.loadFileURL(entry, allowingReadAccessTo: entry.deletingLastPathComponent())
    }

    private func isGame(_ url: URL?) -> Bool {
        guard let url, url.isFileURL, let entry else { return false }
        return url.standardizedFileURL.resolvingSymlinksInPath().path ==
            entry.standardizedFileURL.resolvingSymlinksInPath().path
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard webView === game, action.targetFrame?.isMainFrame == true,
              isGame(action.request.url) else { return .cancel }
        return .allow
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let view = game, view === message.webView, message.frameInfo.isMainFrame,
              isGame(view.url), let text = message.body as? String else { return }
        #if DEBUG && targetEnvironment(simulator)
        if message.name == SimulatorCheck.channel {
            check.record("web", text)
            return
        }
        #endif
        guard message.name == Self.channel, let signal = Signal(rawValue: text),
              view.window?.windowScene?.activationState == .foregroundActive else { return }
        // The game coalesces its own events. Also bound how often the native
        // host can fire if several queued messages arrive together.
        let now = ProcessInfo.processInfo.systemUptime
        guard now - previous >= 0.045 else { return }
        previous = now
        let generator = signal == .seat ? seat : full
        generator.impactOccurred()
        generator.prepare()
        #if DEBUG && targetEnvironment(simulator)
        check.record("impact", signal.rawValue)
        #endif
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        seat.prepare()
        full.prepare()
        #if DEBUG && targetEnvironment(simulator)
        check.start(in: webView)
        #endif
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        open(in: webView)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showFailure(in: webView) }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showFailure(in: webView) }
    }

    private func showFailure(in view: WKWebView) {
        #if DEBUG && targetEnvironment(simulator)
        check.record("error", "local resource could not be loaded")
        #endif
        let label = UILabel()
        label.numberOfLines = 0
        label.textAlignment = .center
        label.text = "未能打开车站。请检查 App 内的游戏资源。"
        label.frame = view.bounds.insetBy(dx: 24, dy: 24)
        label.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(label)
    }
}
