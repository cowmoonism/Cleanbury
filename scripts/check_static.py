"""Dependency-free integrity checks for the static prototype, not a production audit."""

from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
KNOWN_MISSING_H1 = {"about.html", "faq.html", "pricing.html", "service-areas.html"}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.tags = []
        self.feed(path.read_text(encoding="utf-8"))
        self.ids = Counter(a["id"] for _, a in self.tags if a.get("id"))

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


def tracked_files():
    result = subprocess.run(
        ["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True
    )
    return [ROOT / p for p in result.stdout.decode("utf-8").split("\0") if p]


def check():
    errors = []
    warnings = []
    pages = {p.resolve(): Page(p) for p in ROOT.glob("*.html")}
    if not pages:
        errors.append("No HTML pages found")
    references = 0
    for path, page in pages.items():
        label = path.relative_to(ROOT).as_posix()
        for key, count in page.ids.items():
            if count > 1:
                errors.append(f"{label}: duplicate id {key}")
        for tag, predicate in [
            ("html", lambda a: a.get("lang") == "en"),
            ("title", lambda a: True),
            ("meta", lambda a: a.get("name") == "description" and a.get("content")),
            ("meta", lambda a: a.get("name") == "viewport"),
            ("main", lambda a: True),
        ]:
            if sum(t == tag and bool(predicate(a)) for t, a in page.tags) != 1:
                errors.append(f"{label}: expected one {tag} with required attributes")
        for required_id in ["quote", "quoteform", "form-status", "service-select", "nav"]:
            if page.ids[required_id] != 1:
                errors.append(f"{label}: missing shared script element {required_id}")
        heading_count = sum(t == "h1" for t, _ in page.tags)
        if heading_count != 1:
            if label in KNOWN_MISSING_H1 and heading_count == 0:
                warnings.append(f"{label}: expected one h1 (TD-004)")
            else:
                errors.append(f"{label}: expected one h1")
        for tag, attrs in page.tags:
            if tag == "script" and not attrs.get("src"):
                errors.append(f"{label}: inline script requires security review")
            for attr, value in attrs.items():
                if attr.startswith("on"):
                    errors.append(f"{label}: inline event handler {attr}")
                if attr not in ("href", "src") or not value:
                    continue
                parsed = urlsplit(value)
                if parsed.scheme.lower() == "javascript":
                    errors.append(f"{label}: executable URL")
                if parsed.scheme or parsed.netloc:
                    continue
                references += 1
                relative = unquote(parsed.path)
                target = (ROOT / relative.lstrip("/") if relative.startswith("/")
                          else path.parent / relative).resolve() if relative else path
                if not target.is_relative_to(ROOT) or not target.is_file():
                    errors.append(f"{label}: missing or unsafe local target {value}")
                elif parsed.fragment and target in pages:
                    if unquote(parsed.fragment) not in pages[target].ids:
                        errors.append(f"{label}: missing fragment {value}")

    # Report file paths and rule names only; never echo matching secret values.
    rules = {
        "private key": r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
        "GitHub token": r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})",
        "AWS access key": r"\bAKIA[A-Z0-9]{16}\b",
        "Telegram token": r"\b\d{6,12}:[A-Za-z0-9_-]{30,}\b",
        "credential assignment": r'''(?i)(?:password|secret|api[_-]?key|bot[_-]?token)\s*[:=]\s*["'][^"'\s]{8,}["']''',
    }
    files = tracked_files()
    for path in files:
        if path.is_symlink():
            errors.append(f"{path.relative_to(ROOT)}: tracked symlink needs review")
            continue
        name = path.name
        if (name == ".env" or name.startswith(".env.") and name != ".env.example"
                or path.suffix.lower() in (".pem", ".key", ".p12", ".pfx")):
            errors.append(f"{path.relative_to(ROOT)}: private configuration tracked")
        data = path.read_bytes()
        if b"\0" in data:
            continue
        content = data.decode("utf-8")
        for rule, pattern in rules.items():
            if re.search(pattern, content):
                errors.append(f"{path.relative_to(ROOT)}: possible {rule}")
    print(f"Checked {len(pages)} HTML pages, {references} local references, {len(files)} tracked files")
    for warning in warnings:
        print(f"KNOWN FINDING: {warning}")
    for error in errors:
        print(f"ERROR: {error}")
    print(f"Result: {len(errors)} errors; {len(warnings)} documented heading findings")
    return bool(errors)


if __name__ == "__main__":
    sys.exit(check())
