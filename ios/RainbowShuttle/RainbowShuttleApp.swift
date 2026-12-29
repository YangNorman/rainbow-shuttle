import SwiftUI
import WebKit

@main
@MainActor
struct RainbowShuttleApp: App {
    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 0.44, green: 0.81, blue: 0.99).ignoresSafeArea()
                GameScreen()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .clipped()
            }
            .preferredColorScheme(.light)
        }
    }
}

/// The entire game is provided by the same build inputs as the website.
/// Only the background extends under the camera and home indicator.
@MainActor
struct GameScreen: UIViewRepresentable {
    func makeCoordinator() -> GameBridge { GameBridge() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        let controller = config.userContentController
        controller.add(context.coordinator, name: GameBridge.channel)
        #if DEBUG && targetEnvironment(simulator)
        context.coordinator.check.install(on: controller, handler: context.coordinator)
        #endif
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.allowsBackForwardNavigationGestures = false
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.backgroundColor = .clear
        context.coordinator.open(in: view)
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    static func dismantleUIView(_ view: WKWebView, coordinator: GameBridge) {
        view.stopLoading()
        view.navigationDelegate = nil
        let controller = view.configuration.userContentController
        controller.removeScriptMessageHandler(forName: GameBridge.channel)
        #if DEBUG && targetEnvironment(simulator)
        controller.removeScriptMessageHandler(forName: SimulatorCheck.channel)
        #endif
        controller.removeAllUserScripts()
    }
}
