"""Collect available upstream notices from the locked Windows build inputs."""
import json
import os
import tomllib
from pathlib import Path

registry = Path(os.getenv("CARGO_HOME", Path.home() / ".cargo")) / "registry/src"
out = Path("docs/third-party/Dependency-Notices.txt")
sections = {}
rows = []
def record(name, version, folder, license):
    texts = []
    for p in sorted(folder.iterdir()):
        if p.is_file() and p.name.lower().startswith(("license", "licence", "notice", "copying", "copyright", "unlicense")):
            text = p.read_text(encoding="utf8", errors="replace").strip()
            if text:
                if text not in sections:
                    sections[text] = len(sections) + 1
                texts.append(str(sections[text]))
    rows.append(f"{name} {version} | {license} | {', '.join(texts)}")

for name, dep in json.loads(Path("package-lock.json").read_text(encoding="utf8"))["packages"].items():
    if name and not dep.get("dev") and Path(name).is_dir():
        record("npm " + name.split("node_modules/")[-1], dep["version"], Path(name), dep.get("license",""))

for crate in tomllib.loads(Path("src-tauri/Cargo.lock").read_text(encoding="utf8"))["package"]:
    if not crate.get("source","").startswith("registry+"):
        continue
    name, version = crate["name"], crate["version"]
    folder = next(registry.glob(f"*/{name}-{version}"), None)
    if folder:
        manifest = tomllib.loads((folder / "Cargo.toml").read_text(encoding="utf8"))["package"]
        record(f"Rust https://crates.io/crates/{name}", version, folder, manifest.get("license", manifest.get("license-file","")))

with out.open("w", encoding="utf8", newline="\n") as f:
    f.write("Dependency references and available notices from local package sources.\n")
    f.write("Includes build-only or optional crates. See lock files for exact source versions.\n")
    f.write("Package | license expression | text reference(s)\n\n")
    f.write("\n".join(sorted(rows)))
    for text, index in sections.items():
        f.write(f"\n\n----- [{index}] -----\n{text}\n")
print(len(rows), "package references,",len(sections),"distinct notices")
