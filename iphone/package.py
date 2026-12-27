"""Build the small Scripting import package from the reviewed host sources."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import json

ROOT = Path(__file__).resolve().parent
SOURCES = ("script.json", "index.tsx")
archive = ROOT / "RainbowShuttle.zip"
assert json.loads((ROOT / "host" / "script.json").read_text(encoding="utf-8"))["name"] == "RainbowShuttle"
with ZipFile(archive, "w") as dest:
    for name in SOURCES:
        text = (ROOT / "host" / name).read_text(encoding="utf-8")
        dest.writestr(ZipInfo(name), text.encode(), compress_type=ZIP_DEFLATED)
with ZipFile(archive) as package:
    assert package.testzip() is None
    assert package.namelist() == list(SOURCES)
    for name in SOURCES:
        assert package.read(name).decode() == (ROOT / "host" / name).read_text(encoding="utf-8")
print(archive.name, archive.stat().st_size, "bytes")
