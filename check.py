"""Verify the pinned offline snapshots, examples and report exports."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from xml.etree import ElementTree
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent


def verify_sources(sources):
    expected = set()
    for name, record in sources.items():
        if not name.isascii() or not name.replace("-", "").isalnum():
            raise ValueError("Unexpected recipe name")
        folder = ROOT / "recipes" / name
        for path, digest in record["sha256"].items():
            file = folder / path
            if not file.resolve().is_relative_to(folder.resolve()) or file.is_symlink():
                raise ValueError(f"Invalid snapshot path {file}")
            if hashlib.sha256(file.read_bytes()).hexdigest() != digest:
                raise ValueError(f"Snapshot mismatch in {name}/{path}")
            expected.add(file)
    actual = {p for p in (ROOT / "recipes").rglob("*")
              if p.is_file() and "__pycache__" not in p.parts}
    if actual != expected:
        raise ValueError(f"Check files in sources.json: {actual ^ expected}")


def check_recipe(name, record):
    folder = ROOT / "recipes" / name
    cmd = ([sys.executable, "-B", "-m", "examples.first_run"] if name == "pulse-asgi"
           else ["node", "examples/first-run.mjs"])
    result = subprocess.run(cmd, cwd=folder, check=True, timeout=30,
                            stdout=subprocess.PIPE, encoding="utf-8")
    if result.stdout.strip() != record["output"]:
        raise ValueError(f"Unexpected result from {name}: {result.stdout}")
    print(f"{name:14} {record['output']}", flush=True)


def check_exports():
    with tempfile.TemporaryDirectory() as temp:
        destination = Path(temp) / "reports"
        subprocess.run(["node", "reports.mjs", "orders.csv", destination],
                       cwd=ROOT, check=True, timeout=30)
        for ext, part in (("docx", "word/document.xml"),
                          ("xlsx", "xl/worksheets/sheet1.xml")):
            with ZipFile(destination / ("report." + ext)) as archive:
                if archive.testzip() or part not in archive.namelist():
                    raise ValueError(f"Invalid {ext} archive")
                for file in archive.namelist():
                    if file.endswith((".xml", ".rels")):
                        ElementTree.fromstring(archive.read(file))
        pdf = (destination / "report.pdf").read_bytes()
        if not pdf.startswith(b"%PDF-") or not pdf.rstrip().endswith(b"%%EOF"):
            raise ValueError("Invalid PDF envelope")


def main():
    sources = json.loads((ROOT / "sources.json").read_text(encoding="utf-8"))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", nargs="?", choices=sorted(sources))
    name = parser.parse_args().name
    verify_sources(sources)
    for recipe in ([name] if name else sources):
        check_recipe(recipe, sources[recipe])
    if not name:
        subprocess.run(["node", "--test", "test-reports.mjs", "test-downtime.mjs"], cwd=ROOT,
                       timeout=60, check=True)
        check_exports()


if __name__ == "__main__":
    main()
