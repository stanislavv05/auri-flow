import AppKit
import WebKit

/// The web page can use this interface only from the main frame of the bundled document.
@MainActor
final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
    weak var webView: WKWebView?
    private let page: URL
    private let storage: Storage
    private let reminders = Reminders()
    private var writes = 0

    init(page: URL, directory: URL) {
        self.page = page
        self.storage = Storage(directory: directory)
    }

    var hasPendingWrites: Bool { writes > 0 }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping @MainActor (Any?, String?) -> Void) {
        guard message.name == "flow",
              let webView, webView === message.webView, webView.url == page,
              message.frameInfo.isMainFrame, message.frameInfo.request.url == page,
              page.isFileURL,
              let input = message.body as? [String: Any],
              let op = input["op"] as? String else {
            replyHandler(nil, "FLOW_UNTRUSTED")
            return
        }
        let writing = ["save", "create", "update", "complete"].contains(op)
        if writing { writes += 1 }
        Task { @MainActor in
            defer { if writing { self.writes -= 1 } }
            do {
                switch op {
                case "load":
                    let result = try await storage.load()
                    replyHandler(["json": result.json, "recovered": result.recovered], nil)
                case "save":
                    guard let json = input["json"] as? String else { throw Storage.Failure.invalid }
                    try await storage.save(json)
                    replyHandler(["ok": true], nil)
                case "settings":
                    #if FLOW_CHECK
                    let opened = false
                    #else
                    let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Reminders")!
                    let opened = NSWorkspace.shared.open(url)
                    #endif
                    replyHandler(["opened": opened], nil)
                case "snapshot", "authorize", "create", "update", "complete":
                    let result = try await reminders.handle(input)
                    if ["snapshot", "authorize"].contains(op),
                       let status = result["status"] as? String,
                       ["notDetermined", "restricted", "denied", "authorized"].contains(status) {
                        let lists = (result["lists"] as? [Any])?.count ?? 0
                        let tasks = (result["tasks"] as? [Any])?.count ?? 0
                        // Cosmetic diagnostics must never hide a successful EventKit operation.
                        try? await storage.status(status, lists: lists, tasks: tasks)
                    }
                    replyHandler(result, nil)
                default:
                    replyHandler(nil, "FLOW_OPERATION")
                }
            } catch {
                if op == "load" { replyHandler(nil, "FLOW_LOAD") }
                else if op == "save" { replyHandler(nil, "FLOW_SAVE") }
                else {
                    let token = error.localizedDescription
                    replyHandler(nil, token.hasPrefix("FLOW_") ? token : "FLOW_REMINDERS")
                }
            }
        }
    }
}
