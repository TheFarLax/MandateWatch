"""Create the downloadable source ZIP without hosted metadata or signing material."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
release = root / "public" / "MandateWatch.zip"
primary = ("README.md", "CHANGELOG.md", "index.html", "package.json", "package-lock.json", "requirements.txt", ".gitignore")
folders = ("contracts", "src", "docs", "scripts", "tests", "verification", "public")
paths = [root / item for item in primary]
for directory in folders:
    for file in (root / directory).rglob("*"):
        relative = file.relative_to(root)
        if (file.is_file() and not any(part.startswith(".") or part == "__pycache__" for part in relative.parts)
                and file.suffix not in (".pyc", ".zip") and not file.name.endswith(".private.json")):
            paths.append(file)
with ZipFile(release, "w", ZIP_DEFLATED, compresslevel=9) as archive:
    for file in sorted(paths):
        assert not file.is_symlink()
        archive.write(file, "MandateWatch/" + file.relative_to(root).as_posix())
with ZipFile(release) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == len(paths)
    for file in paths:
        assert archive.read("MandateWatch/" + file.relative_to(root).as_posix()) == file.read_bytes()
print(f"{len(paths)} files · {release.stat().st_size} bytes · {sha256(release.read_bytes()).hexdigest()}")
