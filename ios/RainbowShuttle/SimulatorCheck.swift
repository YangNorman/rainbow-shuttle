#if DEBUG && targetEnvironment(simulator)
import Foundation
import WebKit

/// Only active for an explicit diagnostic launch of a simulator Debug build.
/// A physical device or a Release binary contains none of this instrumentation.
@MainActor
final class SimulatorCheck {
    static let channel = "shuttleCheck"
    private let enabled = ProcessInfo.processInfo.arguments.contains("--verify-boarding")
    private var events: [[String: Any]] = []
    private var started = false

    func install(on controller: WKUserContentController, handler: WKScriptMessageHandler) {
        if enabled { controller.add(handler, name: Self.channel) }
    }

    func record(_ source: String, _ event: String) {
        guard enabled, events.count < 300 else { return }
        let ms = Int(ProcessInfo.processInfo.systemUptime * 1000)
        events.append(["source": source, "event": String(event.prefix(260)), "ms": ms])
        let output = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("ride.json")
        do {
            let data = try JSONSerialization.data(withJSONObject: events, options: [.prettyPrinted, .sortedKeys])
            try data.write(to: output, options: .atomic)
        } catch {
            print("Unable to record simulator check: \(error)")
        }
    }

    func start(in view: WKWebView) {
        guard enabled, !started else { return }
        started = true
        record("app", "loaded")
        view.evaluateJavaScript(Self.script) { [weak self] _, error in
            if let error { self?.record("error", error.localizedDescription) }
        }
    }

    /// Use only the visible controls for the ride. Tests neither seed the board
    /// nor invoke the feedback function, and do not read a solution.
    private static let script = #"""
    (() => {
      const mark = tag => window.webkit.messageHandlers.shuttleCheck.postMessage(tag);
      const q = s => document.querySelector(s);
      const count = () => parseInt(q('#count').textContent, 10);
      const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
      const check = (ok, label) => { if (!ok) throw Error(label); };
      const until = async (fn, what) => {
        const end = Date.now() + 20000;
        while (!fn()) {
          check(Date.now() < end, 'timeout: ' + what);
          await delay(35);
        }
      };
      const press = sel => {
        const b = q(sel);
        check(b && !b.disabled, 'control missing or disabled: ' + sel);
        b.click();
      };
      const board = '.track:nth-child(2) .lane';
      const close = '#dialog button.close';
      async function ride() {
        await until(() => !document.hidden && q(board) && innerWidth > 100, 'game ready');
        check(location.protocol === 'file:', 'unexpected origin');
        check(window.Feedback.kind === 'native', 'no native bridge');
        check(count() === 0, 'expected fresh save');
        const art = q('#board').getBoundingClientRect();
        check(art.width > 150 && art.height > 120, 'empty board');
        check(q('#cat').naturalWidth > 0, 'missing bundled artwork');
        press('#sound');
        mark('ready');
        await delay(3000);
        mark('dispatch');
        press(board);
        await until(() => count() > 0, 'first seat');
        mark('arriving:' + count());
        await until(() => count() >= 5, 'passengers moving');
        press('#pause');
        const stopped = count();
        mark('paused:' + stopped);
        await delay(700);
        check(count() === stopped, 'game moved while paused');
        mark('resume');
        press('#dialog .action[data-do="close"]');
        await until(() => count() === 34 && !q('.ghost'), 'first full bus');
        mark('full:34');
        press('#undo');
        check(count() === 0, 'undo did not restore the ride');
        mark('undo');
        press('#pause');
        press('[data-do="tactile"]');
        check(q('#vibeEnabled').checked, 'test started disabled');
        mark('settings');
        await delay(1800);
        press('#vibeTest');
        await delay(350);
        press('#vibeEnabled');
        check(!q('#vibeEnabled').checked, 'toggle failed');
        press(close);
        mark('off');
        press(board);
        await until(() => count() === 34 && !q('.ghost'), 'silent ride');
        mark('silent:34');
        press('#undo');
        check(count() === 0, 'second undo failed');
        press('#pause');
        press('[data-do="tactile"]');
        press('#vibeEnabled');
        press(close);
        mark('pass');
      }
      ride().catch(error => mark('error:' + String(error)));
    })();
    true;
    """#
}
#endif
