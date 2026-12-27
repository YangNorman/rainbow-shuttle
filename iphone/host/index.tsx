import { Script } from "scripting"

// The same HTTPS game as the web edition. This host only accepts three
// predefined tap events. It never asks for a login or reads the clipboard.
const HOME = "https://yangnorman.github.io/rainbow-shuttle/"
const web = new WebViewController()
const allowed = (s: string) => s === HOME || s === HOME + "?host=iphone"
let last = -Infinity

async function play() {
  web.shouldAllowRequest = async request => allowed(request.url)
  await web.addScriptMessageHandler<string, boolean>("rainbowBoarding", (event, info) => {
    if (info && (!info.frame.isMainFrame || !allowed(info.frame.url ?? ""))) return false
    if (event !== "seat" && event !== "full" && event !== "test") return false
    const now = Date.now()
    if (now - last < 45) return false
    last = now
    if (event === "seat") HapticFeedback.lightImpact()
    else HapticFeedback.mediumImpact()
    return true
  }, { includeFrameInfo: true })
  const loaded = await web.loadURL(HOME + "?host=iphone")
  if (!loaded) {
    await web.loadHTML('<meta name="viewport" content="width=device-width,initial-scale=1"><p style="padding:24px;font:18px system-ui">无法连接彩虹巴士。请检查网络，然后重新打开。</p>')
  }
  await web.present({ fullscreen: true, navigationTitle: "彩虹巴士" })
}

play().catch(error => console.error(String(error))).finally(() => {
  web.dispose()
  Script.exit()
})
