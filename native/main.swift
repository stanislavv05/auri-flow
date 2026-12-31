import AppKit
import WebKit
#if !FLOW_CHECK
import EventKit
#endif

@MainActor
final class Flow: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private var window: NSWindow!
    private weak var browser: WKWebView?
    private let page = Bundle.main.url(forResource: "Flow", withExtension: "html")
    private var bridge: Bridge?
    private var refresh: Task<Void, Never>?
    private var terminating = false
    private var quitWatchdog: Task<Void, Never>?
    private var didRecover = false
    private var showingRecovery = false

    private enum Language: String { case en, ru }
    private var language: Language = .en

    private func tr(_ ru: String, _ en: String) -> String {
        language == .ru ? ru : en
    }

    private let appTitle = "Auri Flow"

    private enum Theme: String {
        case dark, light

        var background: NSColor {
            switch self {
            case .dark: NSColor(srgbRed: 11/255, green: 25/255, blue: 49/255, alpha: 1)
            case .light: NSColor(srgbRed: 246/255, green: 242/255, blue: 233/255, alpha: 1)
            }
        }
    }

    private func apply(_ theme: Theme) {
        window.appearance = NSAppearance(named: theme == .dark ? .darkAqua : .aqua)
        window.backgroundColor = theme.background
        browser?.underPageBackgroundColor = theme.background
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.name == "formaTheme" || message.name == "formaLocale",
              let browser, message.webView === browser,
              message.frameInfo.isMainFrame, let page, message.frameInfo.request.url == page,
              let value = message.body as? String else { return }
        if message.name == "formaLocale" {
            guard let next = Language(rawValue: value), next != language else { return }
            language = next
            window.title = appTitle
            installMenus()
            return
        }
        guard let theme = Theme(rawValue: value) else { return }
        apply(theme)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let page else {
            let alert = NSAlert()
            alert.messageText = tr("Не удалось открыть Auri Flow", "Auri Flow couldn’t open")
            alert.informativeText = tr("В приложении отсутствует файл Flow.html.", "The app is missing Flow.html.")
            alert.addButton(withTitle: tr("Закрыть", "Close"))
            alert.runModal()
            NSApp.terminate(nil)
            return
        }
        installMenus()
        let frame = NSRect(x: 0, y: 0, width: 1340, height: 858)
        let style: NSWindow.StyleMask = [.titled, .closable, .miniaturizable, .resizable]
        // AppKit sizes the title bar (32 pt on macOS 27) above the WebKit content.
        window = NSWindow(contentRect: NSWindow.contentRect(forFrameRect: frame, styleMask: style),
                          styleMask: style, backing: .buffered, defer: false)
        window.title = appTitle
        window.delegate = self
        window.minSize = NSSize(width: 1060, height: 700)
        window.tabbingMode = .disallowed
        window.isReleasedWhenClosed = false
        window.titlebarAppearsTransparent = true
        window.titlebarSeparatorStyle = .none
        window.center()
        #if !FLOW_CHECK
        window.setFrameAutosaveName("Auri Flow Main")
        #endif

        let config = WKWebViewConfiguration()
        config.preferences.tabFocusesLinks = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.allowsAirPlayForMediaPlayback = false
        config.userContentController.add(self, name: "formaTheme")
        config.userContentController.add(self, name: "formaLocale")
        #if FLOW_CHECK
        let directory = Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("fixture-data", isDirectory: true)
        #else
        let directory = URL.applicationSupportDirectory.appendingPathComponent("Auri Flow Community", isDirectory: true)
        #endif
        config.websiteDataStore = .nonPersistent()
        let bridge = Bridge(page: page, directory: directory)
        self.bridge = bridge
        config.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name: "flow")
        let browser = WKWebView(frame: window.contentView!.bounds, configuration: config)
        self.browser = browser
        bridge.webView = browser
        apply(.dark)
        browser.navigationDelegate = self
        browser.uiDelegate = self
        browser.allowsLinkPreview = false
        browser.allowsBackForwardNavigationGestures = false
        browser.allowsMagnification = false
        browser.autoresizingMask = [.width, .height]
        // Keep the solid window background visible until the local page is ready.
        browser.alphaValue = 0
        window.contentView!.addSubview(browser)
        #if FLOW_CHECK
        DispatchQueue.main.asyncAfter(deadline: .now()+30) { print("FLOW_CHECK_TIMEOUT"); exit(4) }
        #else
        NotificationCenter.default.addObserver(self, selector: #selector(queueRefresh),
            name: .EKEventStoreChanged, object: nil)
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(queueRefresh),
            name: NSWorkspace.didWakeNotification, object: nil)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate()
        #endif
        browser.loadFileURL(page, allowingReadAccessTo: page)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView.url == page else { return }
        webView.alphaValue = 1
        window.makeFirstResponder(webView)
        #if FLOW_CHECK
        let check = """
            if ((await window.startup).tasks.length !== 1) return "startup bridge";
            const send = body => window.webkit.messageHandlers.flow.postMessage(body);
            const reject = async (input, message) => {
               try { await send(input) } catch (e) { return String(e).includes(message) }
               return false;
            };
            const payload = JSON.stringify({demo: "Test", date: "2026-01-01"});
            if (!await reject({op:"save", json:payload}, "FLOW_SAVE")) return "save before load";
            if ((await send({op:"load"})).json !== "") return "initial state";
            if (!await reject({op:"save",json:"{"},"FLOW_SAVE")) return "invalid JSON";
            await send({op:"save",json:payload});
            if ((await send({op:"load"})).json !== payload) return "roundtrip";
            if ((await send({op:"authorize"})).lists.length !== 1) return "fixture authorization";
            if ((await send({op:"snapshot"})).tasks.length !== 1) return "fixture snapshot";
            if (!await reject({op:"unknown"},"FLOW_OPERATION")) return "unexpected whitelist";
            window.webkit.messageHandlers.formaTheme.postMessage("light");
            window.webkit.messageHandlers.formaLocale.postMessage("ru");
            window.flowFlush = async () => {
                await new Promise(resolve => setTimeout(resolve, 70));
                await send({op:'save',json:JSON.stringify({onClose:true})});
                return true;
            };
            return "OK";
        """
        webView.callAsyncJavaScript(check, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                print("Bridge", value as? String ?? "missing result")
                guard (value as? String) == "OK" else { exit(7) }
                self.window.performClose(nil)
            case .failure(let error):
                print("Bridge check failed", error)
                exit(6)
            }
        }
        #endif
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard let page, webView === browser, !showingRecovery else { return }
        webView.alphaValue = 0
        // One automatic recovery per launch, even if a page crashes just after didFinish.
        if !didRecover {
            didRecover = true
            webView.loadFileURL(page, allowingReadAccessTo: page)
            return
        }
        showingRecovery = true
        let alert = NSAlert()
        alert.messageText = tr("Страница Auri Flow снова остановилась", "Auri Flow stopped responding again")
        alert.informativeText = tr("При повторной загрузке несохранённые изменения могут потеряться.", "Reloading may discard unsaved changes.")
        alert.addButton(withTitle: tr("Загрузить снова", "Reload"))
        alert.addButton(withTitle: tr("Закрыть", "Close")).keyEquivalent = "\u{1b}"
        alert.beginSheetModal(for: window) { [weak self] result in
            guard let self else { return }
            self.showingRecovery = false
            if result == .alertFirstButtonReturn {
                webView.loadFileURL(page, allowingReadAccessTo: page)
            } else {
                self.window.close()
            }
        }
    }

    // EventKit may post a burst of notifications, including for our own writes.
    @objc nonisolated private func queueRefresh(_ notification: Notification) {
        Task { @MainActor [weak self] in self?.scheduleRefresh() }
    }

    private func scheduleRefresh() {
        refresh?.cancel()
        refresh = Task { @MainActor [weak self] in
            do { try await Task.sleep(for: .milliseconds(500)) } catch { return }
            guard let self, browser?.url == page, !terminating else { return }
            self.dispatchRefresh()
        }
    }

    private func dispatchRefresh() {
        browser?.evaluateJavaScript("void window.flowRefresh?.()", completionHandler: nil)
    }

    func applicationDidBecomeActive(_ notification: Notification) {
        if browser?.url == page { scheduleRefresh() }
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if !terminating { NSApp.terminate(nil) }
        return false
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard !terminating else { return .terminateLater }
        guard let browser, browser.url == page, !showingRecovery else { return .terminateNow }
        terminating = true
        refresh?.cancel()
        quitWatchdog = Task { @MainActor [weak self] in
            do { try await Task.sleep(for: .seconds(15)) } catch { return }
            guard let self, self.terminating else { return }
            self.quitWatchdog = nil
            self.confirmQuit()
        }
        let watchdog = quitWatchdog
        browser.callAsyncJavaScript("return (await window.flowFlush?.()) !== false",
                                    arguments: [:], in: nil, in: .page) { [weak self] result in
            guard let self, self.terminating, self.quitWatchdog == watchdog else { return }
            self.quitWatchdog?.cancel()
            self.quitWatchdog = nil
            if case .success(let ok) = result, (ok as? Bool) == true, self.bridge?.hasPendingWrites != true {
                NSApp.reply(toApplicationShouldTerminate: true)
            } else {
                self.confirmQuit()
            }
        }
        return .terminateLater
    }

    private func confirmQuit() {
        let alert = NSAlert()
        alert.messageText = tr("Некоторые изменения могли не сохраниться", "Some changes may not have been saved")
        alert.informativeText = tr("Вернись в приложение, чтобы повторить сохранение.", "Return to the app to retry saving.")
        alert.addButton(withTitle: tr("Вернуться", "Go Back"))
        alert.addButton(withTitle: tr("Всё равно завершить", "Quit Anyway"))
        alert.beginSheetModal(for: window) { [weak self] response in
            self?.terminating = false
            NSApp.reply(toApplicationShouldTerminate: response == .alertSecondButtonReturn)
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        refresh?.cancel()
        NotificationCenter.default.removeObserver(self)
        NSWorkspace.shared.notificationCenter.removeObserver(self)
        browser?.configuration.userContentController.removeScriptMessageHandler(forName: "flow", contentWorld: .page)
        browser?.configuration.userContentController.removeScriptMessageHandler(forName: "formaTheme")
        browser?.configuration.userContentController.removeScriptMessageHandler(forName: "formaLocale")
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    private static let actions = ["new", "tab:0", "tab:1", "tab:2", "sync", "search"]

    @objc private func performAction(_ item: NSMenuItem) {
        guard !terminating, browser?.url == page, Self.actions.indices.contains(item.tag) else { return }
        browser?.callAsyncJavaScript("if (!document.querySelector('dialog[open]')) await act(command)",
            arguments: ["command": Self.actions[item.tag]], in: nil, in: .page, completionHandler: nil)
    }

    private func installMenus() {
        let bar = NSMenu()
        func menu(_ title: String) -> NSMenu {
            let item = bar.addItem(withTitle: title, action: nil, keyEquivalent: "")
            let submenu = NSMenu(title: title)
            item.submenu = submenu
            return submenu
        }
        let app = menu("Auri Flow")
        app.addItem(withTitle: tr("О программе Auri Flow", "About Auri Flow"), action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: tr("Скрыть Auri Flow", "Hide Auri Flow"), action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: tr("Скрыть остальные", "Hide Others"), action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h").keyEquivalentModifierMask = [.command, .option]
        app.addItem(withTitle: tr("Показать все", "Show All"), action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: tr("Завершить Auri Flow", "Quit Auri Flow"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        func action(_ menu: NSMenu, _ ru: String, _ en: String, _ key: String, _ tag: Int) {
            let item = menu.addItem(withTitle: tr(ru, en), action: #selector(performAction(_:)), keyEquivalent: key)
            item.tag = tag
            item.target = self
        }
        let file = menu(tr("Файл", "File"))
        action(file, "Новая задача", "New Task", "n", 0)
        action(file, "Обновить напоминания", "Refresh Reminders", "r", 4)

        // Leave the target nil so WebKit's focused field handles the editing action.
        let edit = menu(tr("Правка", "Edit"))
        edit.addItem(withTitle: tr("Отменить", "Undo"), action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: tr("Повторить", "Redo"), action: Selector(("redo:")), keyEquivalent: "z").keyEquivalentModifierMask = [.command, .shift]
        edit.addItem(.separator())
        edit.addItem(withTitle: tr("Вырезать", "Cut"), action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: tr("Скопировать", "Copy"), action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: tr("Вставить", "Paste"), action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: tr("Выбрать всё", "Select All"), action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")

        edit.addItem(.separator())
        action(edit, "Найти задачу", "Find Task", "f", 5)

        let view = menu(tr("Вид", "View"))
        action(view, "Сегодня", "Today", "1", 1)
        action(view, "Прогресс", "Progress", "2", 2)
        action(view, "Статистика", "Insights", "3", 3)

        let windows = menu(tr("Окно", "Window"))
        windows.addItem(withTitle: tr("Свернуть", "Minimize"), action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: tr("Масштабировать", "Zoom"), action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        windows.addItem(withTitle: tr("На весь экран", "Enter Full Screen"), action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f").keyEquivalentModifierMask = [.control, .command]
        windows.addItem(withTitle: tr("Закрыть", "Close"), action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        NSApp.windowsMenu = windows
        NSApp.mainMenu = bar
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        let allowed = action.targetFrame?.isMainFrame == true && action.request.url == page
                      && !action.shouldPerformDownload
        decisionHandler(allowed ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        completionHandler(nil)
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
        decisionHandler(.deny)
    }

    // HTML <dialog> stays in WebKit. Only JavaScript alert/confirm/prompt use sheets.
    private func sheet(_ message: String, cancel: Bool = false) -> NSAlert {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: tr("ОК", "OK"))
        if cancel { alert.addButton(withTitle: tr("Отмена", "Cancel")).keyEquivalent = "\u{1b}" }
        return alert
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        sheet(message).beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        sheet(message, cancel: true).beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor (String?) -> Void) {
        let alert = sheet(prompt, cancel: true)
        let field = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        field.stringValue = defaultText ?? ""
        alert.accessoryView = field
        alert.window.initialFirstResponder = field
        alert.beginSheetModal(for: window) { result in
            completionHandler(result == .alertFirstButtonReturn ? field.stringValue : nil)
        }
    }
}

umask(0o077)
let app = NSApplication.shared
let delegate = Flow()
#if FLOW_CHECK
app.setActivationPolicy(.prohibited)
#else
app.setActivationPolicy(.regular)
#endif
app.delegate = delegate
app.run()
