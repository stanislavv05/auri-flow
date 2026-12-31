import AppKit
import WebKit

@MainActor final class Harness: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var web: WKWebView!
    var loaded = false
    var script = ""

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard CommandLine.arguments.count == 3 else { exit(64) }
        let html = URL(fileURLWithPath: CommandLine.arguments[1]).standardizedFileURL
        guard FileManager.default.isReadableFile(atPath: html.path),
              let code = try? String(contentsOfFile: CommandLine.arguments[2], encoding: .utf8) else {
            print("Cannot read HTML or benchmark"); exit(66)
        }
        script = code
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        web = WKWebView(frame: CGRect(x: 0, y: 0, width: 1340, height: 826), configuration: config)
        web.navigationDelegate = self
        web.loadFileURL(html, allowingReadAccessTo: html)
        DispatchQueue.main.asyncAfter(deadline: .now()+80) {
            print("Timed out"); exit(3)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard !loaded else { print("Unexpected navigation"); exit(4) }
        loaded = true
        webView.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                guard let summary = value as? String else { print("Missing report"); exit(5) }
                print(String(summary.prefix(3600)))
                NSApp.terminate(nil)
            case .failure(let error):
                let info = error as NSError
                print("JS error", String(String(describing: info.userInfo["WKJavaScriptExceptionMessage"] ?? info.localizedDescription).prefix(250)))
                exit(6)
            }
        }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        print("WebKit process terminated"); exit(7)
    }
}
let app = NSApplication.shared
let harness = Harness()
app.setActivationPolicy(.prohibited)
app.delegate = harness
app.run()
