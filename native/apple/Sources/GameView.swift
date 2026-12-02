import Foundation
import UniformTypeIdentifiers
#if os(macOS)
import AppKit
#else
import UIKit
#endif
@preconcurrency import WebKit

final class GameView: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    let webView: WKWebView
    private let assets: GameAssets
    private lazy var nearby = Nearby { [weak self] event, done in
        guard let self, GameAssets.contains(self.webView.url),
              let data = try? JSONSerialization.data(withJSONObject: event),
              let text = String(data: data, encoding: .utf8) else { done(); return }
        self.webView.callAsyncJavaScript("window.__voidrunnerNativeReceive?.(message)",
            arguments: ["message": text], in: nil, in: .page) { _ in done() }
    }

    init(directory: URL) {
        assets = GameAssets(directory: directory)
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.preferences.isElementFullscreenEnabled = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        #if os(iOS)
        configuration.allowsInlineMediaPlayback = true
        #endif
        let source = """
        if (location.origin === '\(GameAssets.origin.absoluteString.dropLast())') {
            Object.defineProperty(window, 'VoidrunnerNative', { value: Object.freeze({
                saveCareerFile(text) { window.webkit.messageHandlers.careerFile.postMessage(text); },
                postMessage(message) { window.webkit.messageHandlers.nearby.postMessage(message); }
            }) });
        }
        """
        configuration.userContentController.addUserScript(WKUserScript(source: source,
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        webView = WKWebView(frame: .zero, configuration: configuration)
        super.init()
        // The app delegate owns this view for the lifetime of the application.
        configuration.userContentController.add(self, name: "nearby")
        configuration.userContentController.add(self, name: "careerFile")
        #if os(macOS)
        webView.uiDelegate = self
        #endif
        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        #if os(iOS)
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        #endif
    }

    func start(onError: @escaping (String) -> Void) {
        do {
            try assets.start { [weak self] result in
                guard let self else { return }
                switch result {
                case .success:
                    self.webView.configuration.websiteDataStore.httpCookieStore.setCookie(self.assets.cookie) {
                        self.webView.load(URLRequest(url: GameAssets.origin, cachePolicy: .reloadIgnoringLocalCacheData))
                    }
                case .failure(let error): onError("Could not open the bundled game. \(error.localizedDescription)")
                }
            }
        } catch { onError("Could not open the bundled game. \(error.localizedDescription)") }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.webView === webView, message.frameInfo.isMainFrame,
              GameAssets.contains(message.frameInfo.request.url),
              let text = message.body as? String else { return }
        if message.name == "careerFile" {
            exportCareerFile(text)
            return
        }
        guard text.utf8.count <= 7 * (1 << 20),
              let data = text.data(using: .utf8),
              let command = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
        nearby.command(command)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let allow = action.targetFrame?.isMainFrame == true && GameAssets.contains(action.request.url)
        decisionHandler(allow ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { nearby.stop() }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        nearby.stop()
        webView.reload()
    }
}

private extension GameView {
    func careerSaveFailed() {
        webView.evaluateJavaScript("window.dispatchEvent(new Event('voidrunner-career-save-error'))")
    }

    func exportCareerFile(_ text: String) {
        let name = "voidrunner-career.json"
        #if os(macOS)
        guard let window = webView.window else { careerSaveFailed(); return }
        let panel = NSSavePanel()
        panel.allowedContentTypes = [.json]
        panel.nameFieldStringValue = name
        panel.beginSheetModal(for: window) { response in
            guard response == .OK, let url = panel.url else { return }
            do { try Data(text.utf8).write(to: url, options: .atomic) }
            catch { self.careerSaveFailed() }
        }
        #else
        guard let presenter = webView.window?.rootViewController else { careerSaveFailed(); return }
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let url = dir.appendingPathComponent(name)
            try Data(text.utf8).write(to: url, options: .atomic)
            let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            share.popoverPresentationController?.sourceView = webView
            share.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
            share.completionWithItemsHandler = { _, _, _, error in
                try? FileManager.default.removeItem(at: dir)
                if error != nil { self.careerSaveFailed() }
            }
            presenter.present(share, animated: true)
        } catch {
            try? FileManager.default.removeItem(at: dir)
            careerSaveFailed()
        }
        #endif
    }
}

#if os(macOS)
extension GameView: WKUIDelegate {
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        guard frame.isMainFrame, GameAssets.contains(frame.request.url), let window = webView.window
        else { completionHandler(nil); return }
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        panel.beginSheetModal(for: window) { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
    }
}
#endif
