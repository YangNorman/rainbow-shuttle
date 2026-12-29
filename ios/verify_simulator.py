"""One-shot simulator check, restricted to an ephemeral GitHub macOS runner."""
from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess
import time

from package import BUNDLE_ID, check_app, require


def tool(*args, timeout=90):
    return subprocess.check_output(args, text=True, timeout=timeout).strip()


def sim(*args, timeout=90):
    return tool("xcrun", "simctl", *args, timeout=timeout)


def verify(events):
    labels = [e["event"] for e in events]
    require(labels and labels[-1] == "pass", "Expected completed ride")
    web = [e for e in events if e["source"] == "web"]
    posted = [e for e in events if e["source"] == "impact"]
    require(not any(e["source"] == "error" for e in events), "Native error")
    labels = [e["event"] for e in web]
    require([s.split(":")[0] for s in labels] ==
            ["ready", "dispatch", "arriving", "paused", "resume", "full", "undo",
             "settings", "off", "silent", "pass"], "Unexpected sequence: " + repr(labels))
    require("full:34" in labels and "silent:34" in labels, "Passenger counts")
    times = {e["event"].split(":")[0]: e["ms"] for e in web}
    rides = [e for e in posted if e["event"] in ("seat", "full")]
    require(1 < len(rides) <= 34, "Unexpected number of impact calls")
    require([e["event"] for e in rides].count("full") == 1, "Missing or repeated full bus")
    require(rides[-1]["event"] == "full", "Last impact must mark the full bus")
    require(rides[0]["ms"] - times["dispatch"] >= 1000, "Impact occurred at dispatch")
    require(all(times["dispatch"] < e["ms"] <= times["full"] for e in rides), "Unexpected ride impact")
    require(not any(times["paused"] < e["ms"] < times["resume"] for e in posted), "Impact during pause")
    require(not any(e["ms"] >= times["off"] for e in posted), "Impact when disabled")
    require([e["event"] for e in posted].count("test") == 1, "Manual test")
    return {
        "passengersPerTrip": 34,
        "lightCalls": len(rides) - 1, "fullCalls": 1, "manualTestCalls": 1,
        "pausedCalls": 0, "disabledCalls": 0,
        "firstImpactAfterDispatchMs": rides[0]["ms"] - times["dispatch"],
        "pauseDurationMs": times["resume"] - times["paused"],
        "actualDeviceHapticsVerified": False,
    }


def fresh_phone():
    available = json.loads(sim("list", "devices", "available", "--json"))["devices"]
    phones = []
    for key, devices in available.items():
        if ".iOS-" not in key:
            continue
        version = tuple(map(int, re.findall(r"\d+", key.split(".iOS-")[1])))
        for device in devices:
            model = device.get("deviceTypeIdentifier", "")
            if ".iPhone-" in model and device.get("isAvailable", True):
                pref = {"iPhone 17 Pro": 4, "iPhone 17": 3, "iPhone 16 Pro": 2}.get(device["name"], 1)
                phones.append((version, pref, key, model, device["name"]))
    if phones:
        _, _, runtime, model, name = max(phones)
    else:
        ios = json.loads(sim("list", "runtimes", "--json"))["runtimes"]
        runtime = max((r for r in ios if r.get("isAvailable") and r["name"].startswith("iOS ")),
                      key=lambda r: tuple(map(int, r["version"].split("."))))["identifier"]
        model, name = "com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro", "iPhone 17 Pro"
    udid = sim("create", "Rainbow Shuttle Check", model, runtime).splitlines()[-1].strip()
    require(bool(re.fullmatch("[A-Fa-f0-9-]{36}", udid)), "Invalid simulator identifier")
    return udid, name, runtime


def capture(udid, output, name):
    try:
        sim("io", udid, "screenshot", str(output / (name + ".png")), timeout=12)
    except (subprocess.SubprocessError, OSError) as exc:
        print("Screenshot unavailable:", name, exc)


def exercise(udid, app, output):
    sim("bootstatus", udid, "-b", timeout=300)
    sim("install", udid, str(app))
    print(sim("launch", udid, BUNDLE_ID, "--verify-boarding"))
    container = Path(sim("get_app_container", udid, BUNDLE_ID, "data"))
    trace = container / "Documents" / "ride.json"
    deadline = time.monotonic() + 95
    seen = set()
    events = []
    while time.monotonic() < deadline:
        if not trace.exists():
            time.sleep(0.25)
            continue
        events = json.loads(trace.read_text(encoding="utf-8"))
        labels = [e["event"] for e in events]
        if any(e["source"] == "error" or e["event"].startswith("error:") for e in events):
            break
        for marker, name, lag in [("ready", "01-station", .55), ("dispatch", "02-boarding", 1.05),
                                  ("settings", "03-settings", .45)]:
            if marker in labels and marker not in seen:
                seen.add(marker)
                time.sleep(lag)
                capture(udid, output, name)
        if labels[-1] == "pass":
            break
        time.sleep(.09)
    (output / "ride.json").write_text(json.dumps(events, indent=2), encoding="utf-8")
    capture(udid, output, "04-end")
    print("Native trace:", [e["event"] for e in events])
    return verify(events)


def main():
    require(os.getenv("GITHUB_ACTIONS") == "true" and os.getenv("RUNNER_OS") == "macOS",
            "This diagnostic is for a hosted macOS runner only")
    products = Path(os.environ["RUNNER_TEMP"]) / "shuttle-build" / "Build" / "Products"
    device = products / "Release-iphoneos" / "RainbowShuttle.app"
    simulator = products / "Debug-iphonesimulator" / "RainbowShuttle.app"
    output = Path("evidence").resolve()
    output.mkdir(exist_ok=True)
    report = {"commit": os.getenv("GITHUB_SHA"), "xcode": tool("xcodebuild", "-version"),
              "device": check_app(device, "iphoneos"), "simulator": check_app(simulator, "iphonesimulator"),
              "deviceInstalled": False, "deviceSigned": False}
    report["device"]["architectures"] = tool("xcrun", "lipo", "-archs", str(device / "RainbowShuttle"))
    require("arm64" in report["device"]["architectures"], "Missing physical device architecture")
    require(not (device / "embedded.mobileprovision").exists(), "Unexpected profile")
    def save():
        (output / "build.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(json.dumps(report, indent=2))
    save()
    udid, name, runtime = fresh_phone()
    print("Created an ephemeral", name, runtime)
    try:
        report.update({"model": name, "runtime": runtime})
        report["ride"] = exercise(udid, simulator, output)
        save()
    finally:
        # Only the newly created, disposable simulator can be addressed here.
        subprocess.run(["xcrun", "simctl", "shutdown", udid], check=False, timeout=45)


if __name__ == "__main__":
    main()
