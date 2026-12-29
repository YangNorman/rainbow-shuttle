"""Package a self-contained Xcode source tree and check copied resources."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import plistlib
import re
import struct
import xml.etree.ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
PROJECT = "ios/RainbowShuttle.xcodeproj"
SOURCE = "ios/RainbowShuttle"
SCHEME = PROJECT + "/xcshareddata/xcschemes/RainbowShuttle.xcscheme"
ICON = SOURCE + "/Assets.xcassets/AppIcon.appiconset"
WEB = ("index.html", "style.css", "art.js", "extras.js", "engine.js", "haptics.js", "ui.js", "view.js", "logo.svg", "cat.svg", "balloon.svg", "chain.svg", "sky.svg")
FILES = (
    PROJECT + "/project.pbxproj", SCHEME, SOURCE + "/RainbowShuttleApp.swift",
    SOURCE + "/GameBridge.swift", SOURCE + "/SimulatorCheck.swift",
    SOURCE + "/Assets.xcassets/Contents.json", ICON + "/Contents.json",
    ICON + "/AppIcon.png", "ios/README.md", "ios/package.py", *WEB,
)
BUNDLE_ID = "io.github.yangnorman.RainbowShuttle"


def require(ok: bool, message: str):
    if not ok:
        raise ValueError(message)


def validate():
    project = (ROOT / FILES[0]).read_text("utf-8")
    definitions = re.findall(r"(?m)^\s*([A-F0-9]{24}) = \{\s*isa = ", project)
    references = set(re.findall(r"\b[A-F0-9]{24}\b", project))
    require(len(definitions) == len(set(definitions)), "Duplicate project IDs")
    require(set(definitions) == references, "Missing project IDs")
    scheme = ET.parse(ROOT / SCHEME)
    for element in scheme.findall(".//BuildableReference"):
        require(element.get("BlueprintIdentifier") in references, "Invalid scheme reference")
    for name in WEB:
        require('path = "' + name + '";' in project, "Resource missing: " + name)
    for name in FILES:
        item = ROOT / name
        require(item.resolve().is_relative_to(ROOT), "Resources must be local")
        require(item.is_file() and item.stat().st_size > 0, "Missing: " + name)
    for name in FILES:
        if name.endswith(".json"):
            json.loads((ROOT / name).read_text("utf-8"))
    png = (ROOT / (ICON + "/AppIcon.png")).read_bytes()
    require(struct.unpack(">II", png[16:24]) == (1024, 1024) and png[25] == 2,
            "The icon must be a 1024px RGB image without alpha")
    require("rainbowBoarding" in (ROOT / "haptics.js").read_text("utf-8"), "Missing game bridge")


def package(path: Path):
    validate()
    path.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(path, "w", compression=ZIP_DEFLATED) as z:
        for name in FILES:
            z.write(ROOT / name, "RainbowShuttle/" + name)
    with ZipFile(path) as z:
        require(len(z.namelist()) == len(FILES) and z.testzip() is None, "Invalid ZIP")
        for name in FILES:
            require(z.read("RainbowShuttle/" + name) == (ROOT / name).read_bytes(), name)
    print(f"Verified {len(FILES)} files in {path.name}")


def check_app(path: Path, platform: str):
    with (path / "Info.plist").open("rb") as f:
        info = plistlib.load(f)
    require(info["CFBundleIdentifier"] == BUNDLE_ID, "Incorrect bundle ID")
    require(info["DTPlatformName"] == platform, "Incorrect SDK")
    require((path / "Assets.car").exists(), "Missing asset catalog")
    for name in WEB:
        require((path / "Web" / name).read_bytes() == (ROOT / name).read_bytes(),
                "Compiled asset mismatch: " + name)
    binary = path / info["CFBundleExecutable"]
    require(binary.is_file(), "Missing executable")
    return {"bundleID": BUNDLE_ID, "platform": platform, "sdk": info.get("DTSDKName"),
            "minimumOS": info.get("MinimumOSVersion"), "xcode": info.get("DTXcode"),
            "verifiedWebFiles": len(WEB), "executableBytes": binary.stat().st_size}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "output/ios/RainbowShuttle-Xcode.zip")
    package(parser.parse_args().output)
