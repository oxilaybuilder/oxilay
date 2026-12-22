"""Compile, test and package the WordPress plugin, source and example add-on."""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import time
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
WASM = "assets/wasm/oxilay_core.wasm"


def check_version(tag):
    version = json.loads((ROOT / "package.json").read_text())["version"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise SystemExit("Expected a numeric plugin version in package.json")
    if tag is not None and tag != "v" + version:
        raise SystemExit(f"Tag {tag} does not match plugin version {version}")
    for filename, pattern in [
        ("oxilay.php", r"^ \* Version: (\S+)$"),
        ("oxilay.php", r"^const OXILAY_VERSION = '([^']+)';$"),
        ("readme.txt", r"^Stable tag: (\S+)$"),
    ]:
        if re.findall(pattern, (ROOT / filename).read_text(), re.M) != [version]:
            raise SystemExit(f"Version mismatch in {filename}, expected {version}")
    return version


def files_in(folder):
    for path in sorted((ROOT / folder).rglob("*")):
        relative = path.relative_to(ROOT)
        if path.is_symlink():
            raise ValueError(f"Unexpected symlink: {relative}")
        if path.is_file() and not any(part.startswith(".") for part in relative.parts):
            yield relative.as_posix()


def package(name, paths, prefix="oxilay", base=ROOT):
    output = DIST / (name + ".zip")
    stamp = time.gmtime(int(os.getenv("SOURCE_DATE_EPOCH", 315532800)))[:3] + (0, 0, 0)
    with ZipFile(output, "w") as archive:
        for relative in paths:
            path = ROOT / relative
            if path.is_symlink() or not path.resolve().is_relative_to(ROOT):
                raise ValueError(f"Invalid path: {path}")
            entry = ZipInfo(prefix + "/" + path.relative_to(base).as_posix(), stamp)
            entry.create_system = 3
            entry.external_attr = (0o100755 if path.suffix == ".sh" else 0o100644) << 16
            archive.writestr(entry, path.read_bytes(), ZIP_DEFLATED, compresslevel=9)
    with ZipFile(output) as archive:
        names = archive.namelist()
        if archive.testzip() or len(set(names)) != len(names):
            raise ValueError(f"Invalid archive: {output}")
        if prefix == "oxilay":
            archive.getinfo("oxilay/oxilay.php")
            if archive.read("oxilay/" + WASM) != (ROOT / WASM).read_bytes():
                raise ValueError("Packaged module differs from the tested build")
    print(f"{output.name}  {len(names)} files")
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tag", help="Require a matching release tag, e.g. v1.0.1")
    args = parser.parse_args()
    version = check_version(args.tag)
    subprocess.run(["npm", "run", "build:assets"], cwd=ROOT, check=True)
    subprocess.run(["bash", "build-wasm.sh"], cwd=ROOT, check=True)
    subprocess.run(["cargo", "test", "--locked", "--manifest-path", "rust/Cargo.toml"],
                   cwd=ROOT, check=True)
    tests = sorted((ROOT / "tests").glob("*.test.cjs"))
    subprocess.run(["node", "--test", *tests], cwd=ROOT, check=True)
    for folder in ["includes", "views", "examples", "tests"]:
        for path in sorted((ROOT / folder).rglob("*.php")):
            subprocess.run(["php", "-l", path], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["php", "-l", ROOT / "oxilay.php"], check=True)
    DIST.mkdir(exist_ok=True)
    plugin = ["oxilay.php", "readme.txt", "rust/Cargo.toml", "rust/Cargo.lock"]
    for folder in ("assets", "views", "includes", "rust/src"):
        plugin.extend(files_in(folder))
    subprocess.run(["php", "-l", ROOT / "uninstall.php"], check=True)
    plugin.extend(["LICENSE.txt", "THIRD-PARTY-NOTICES.txt", "uninstall.php"])
    notices = (ROOT / "THIRD-PARTY-NOTICES.txt").read_text()
    tree = subprocess.check_output([
        "cargo", "tree", "--locked", "--target", "wasm32-unknown-unknown",
        "--manifest-path", str(ROOT / "rust/Cargo.toml"), "-e", "normal",
        "--prefix", "none", "--format", "{p}",
    ], text=True)
    for component in tree.splitlines()[1:]:
        dependency = " ".join(component.split()[:2])
        if dependency + " (MIT)" not in notices:
            raise ValueError("Check dependency license and include notice for " + dependency)
    required = {"assets/plex/LICENSE-sans.txt", "assets/plex/LICENSE-mono.txt",
                "assets/swiper/LICENSE", "assets/fontawesome/LICENSE.txt",
                "assets/google-fonts/SOURCES.md"}
    required.update(str(Path(p).parent / "LICENSE.txt") for p in plugin
                    if p.startswith("assets/google-fonts/") and p.endswith(".woff2"))
    for path in required:
        if path not in plugin or not (ROOT / path).stat().st_size:
            raise ValueError("Missing license or attribution: " + path)
    install = package("oxilay-" + version, plugin)
    shutil.copyfile(install, DIST / "oxilay.zip")
    digest = hashlib.sha256(install.read_bytes()).hexdigest()
    (DIST / (install.name + ".sha256")).write_text(f"{digest}  {install.name}\n")
    development = [
        "README.md", "build-release.py", "build-assets.cjs", "postcss.config.cjs", "package-lock.json", "build-wasm.sh", "composer.json",
        "phpcs.xml.dist", "package.json", ".prettierrc.cjs", "eslint.config.cjs",
        "stylelint.config.cjs", ".gitignore", ".github/workflows/release.yml",
    ]
    development.extend(files_in("docs"))
    development.extend(p for p in files_in("tests") if p.endswith((".cjs", ".php")))
    example = "examples/oxilay-callout"
    addon = [p for p in files_in(example) if p.endswith((".php", ".js", ".css"))]
    package("oxilay-source", plugin + development + addon)
    package("oxilay-callout", addon, "oxilay-callout", ROOT / example)


if __name__ == "__main__":
    main()
