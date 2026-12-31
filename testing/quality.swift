import AppKit
import WebKit

// Isolated WKWebView with no EventKit framework, shell, or real bridge.
@MainActor final class Harness: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var web: WKWebView!
    var loaded = false
    var script = ""

    func applicationDidFinishLaunching(_ notification: Notification) {
        let home = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        let html = home.appendingPathComponent("Flow.html")
        guard FileManager.default.isReadableFile(atPath: html.path),
              let code = try? String(contentsOf: home.appendingPathComponent("testing/quality.js"), encoding: .utf8),
              let fixture = try? String(contentsOf: home.appendingPathComponent("testing/quality-fixture.js"), encoding: .utf8) else {
            print("Cannot read HTML or QA fixtures"); exit(66)
        }
        script = code
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addUserScript(WKUserScript(source:fixture, injectionTime:.atDocumentStart, forMainFrameOnly:true))
        let w = Int(CommandLine.arguments.dropFirst().first ?? "") ?? 1340
        let h = Int(CommandLine.arguments.dropFirst(2).first ?? "") ?? 826
        web = WKWebView(frame: CGRect(x: 0, y: 0, width: w, height: h), configuration: config)
        web.navigationDelegate = self
        web.loadFileURL(html, allowingReadAccessTo: html)
        DispatchQueue.main.asyncAfter(deadline: .now()+70) {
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
                print(summary)
                if !summary.contains("\"failed\":[]"){exit(8)}
                NSApp.terminate(nil)
            case .failure(let error):
                let info = error as NSError
                print("JS error", String(String(describing: info.userInfo["WKJavaScriptExceptionMessage"] ?? info.localizedDescription).prefix(250)))
                webView.evaluateJavaScript("JSON.stringify(window.qa?.errors)") { s, _ in
                    print(s ?? "no errors recorded")
                    exit(6)
                }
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
