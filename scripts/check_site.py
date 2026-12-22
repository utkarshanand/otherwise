#!/usr/bin/env python3
"""Check literal local HTML/CSS references and common credential patterns.

No network calls are made. Findings are file/line/rule only, never the value.
This is a baseline, not a full security scanner or external link checker.
"""
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
BASE = "/otherwise/"
RULES = {
    "OpenAI-style key": re.compile(r"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}\b"),
    "GitHub token": re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{35,})\b"),
    "AWS access key": re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
    "Google API key": re.compile(r"\bAIza[A-Za-z0-9_-]{35}\b"),
    "Private key": re.compile(r"-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----"),
    "Slack token": re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{24,}\b"),
    "Credential assignment": re.compile(r"""(?ix)\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|database[_-]?url|password)\b\s*[:=]\s*["']([A-Za-z0-9_:/+@.-]{20,})["']"""),
    "Credentialed database URL": re.compile(r"(?i)\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis)://[^\s/:'\"]+:[^\s/@'\"]+@"),
}
CSS_REF = re.compile(r"""url\(\s*['"]?([^'")]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]""", re.I)


class References(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in {"href", "src", "poster"} and value:
                self.refs.append((self.getpos()[0], value))

    handle_startendtag = handle_starttag


def resolve_reference(source, value):
    try:
        url = urlsplit(value.strip())
    except ValueError:
        return None
    if url.scheme or url.netloc or not url.path:
        return None
    path = unquote(url.path)
    if path.startswith(BASE):
        target = ROOT / path.removeprefix(BASE)
    elif path.startswith("/"):
        # A project site must use its own base path for root-relative URLs.
        return False
    else:
        target = source.parent / path
    target = target.resolve()
    if not target.is_relative_to(ROOT):
        return False
    if target.is_dir():
        target = target / "index.html"
    return target.is_file()


def secret_findings(content):
    for line, value in enumerate(content.splitlines(), 1):
        for label, pattern in RULES.items():
            if pattern.search(value):
                yield (line, label)


def tracked_paths():
    entries = subprocess.check_output(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=ROOT
    )
    return [ROOT / p for p in sorted(set(entries.decode().split("\0"))) if p]


def main():
    # Exercise matching and the local path resolver without embedding a real key.
    assert list(secret_findings("key = " + "ghp_" + "A" * 36)) == [(1, "GitHub token")]
    assert resolve_reference(ROOT / "index.html", "./explorations/") is True
    assert resolve_reference(ROOT / "index.html", "./no-such-stability-test-page/") is False
    bad = []
    refs = scanned = 0
    for source in tracked_paths():
        if not source.is_file():
            continue
        rel = source.relative_to(ROOT)
        if source.name in {".env", ".env.local", ".env.production", ".env.development"}:
            bad.append(f"{rel}: environment file must not be committed")
        try:
            content = source.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        scanned += 1
        for line, label in secret_findings(content):
            bad.append(f"{rel}:{line}: possible credential ({label}); value withheld")
        if source.suffix == ".html":
            parser = References()
            parser.feed(content)
            references = parser.refs
        elif source.suffix == ".css":
            references = [
                (content.count("\n", 0, m.start()) + 1, (m[1] or m[2]).strip())
                for m in CSS_REF.finditer(content)
            ]
        else:
            continue
        for line, value in references:
            result = resolve_reference(source, value)
            if result is not None:
                refs += 1
            if result is False:
                bad.append(f"{rel}:{line}: missing local reference (inspect the source attribute)")
    print(f"Checked {refs} local references and {scanned} text files.")
    if bad:
        for item in bad:
            print(item, file=sys.stderr)
        return 1
    print("Local reference and credential-pattern checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
