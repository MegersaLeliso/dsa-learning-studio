#!/usr/bin/env python3
"""DSA Learning Studio: a local, dependency-free dashboard for learning data structures and algorithms."""

import json
import mimetypes
import os
import queue
import re
import subprocess
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit


APP_DIR = Path(__file__).resolve().parent
INDEX_FILE = APP_DIR / "index.html"
STATIC_DIR = APP_DIR / "static"
DEFAULT_ALGORITHMS_DIR = APP_DIR / "algorithms"
STATIC_TYPES = {
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json; charset=utf-8",
}
LEARNING_SUFFIXES = {".pdf", ".pptx", ".key"}
MAX_REQUEST_BYTES = 100_000
MAX_INPUT_BYTES = 64_000
MAX_OUTPUT_CHARS = 800_000
MAX_JOBS = 20
JOB_TIMEOUT_SECONDS = 900

jobs = {}
jobs_lock = threading.Lock()
active_job = None
catalog_cache = None
catalog_lock = threading.Lock()


def set_algorithms_dir(path):
    """Point the catalog at an optional checkout of williamfiset/algorithms."""
    global ROOT, MAIN_DIR, SLIDES_DIR, REFERENCES_DIR, catalog_cache
    ROOT = Path(path).expanduser().resolve()
    MAIN_DIR = ROOT / "src/main/java/com/williamfiset/algorithms"
    SLIDES_DIR = ROOT / "slides"
    REFERENCES_DIR = ROOT / "references"
    with catalog_lock:
        catalog_cache = None


set_algorithms_dir(os.environ.get("ALGORITHMS_DIR") or DEFAULT_ALGORITHMS_DIR)


def read_rule_blocks(text):
    start_pattern = re.compile(r"(?m)^\s*(java_binary|java_test)\s*\(")
    for match in start_pattern.finditer(text):
        open_paren = text.find("(", match.start())
        depth = 1
        quoted = None
        escaped = False
        in_comment = False
        index = open_paren + 1
        while index < len(text) and depth:
            char = text[index]
            if in_comment:
                if char == "\n":
                    in_comment = False
            elif quoted:
                if escaped:
                    escaped = False
                elif char == "\\":
                    escaped = True
                elif char == quoted:
                    quoted = None
            elif char == "#":
                in_comment = True
            elif char in ("'", '"'):
                quoted = char
            elif char == "(":
                depth += 1
            elif char == ")":
                depth -= 1
            index += 1
        if depth == 0:
            yield match.group(1), text[open_paren + 1 : index - 1]


def attribute_string(block, attribute):
    match = re.search(r"\b" + re.escape(attribute) + r'\s*=\s*"([^"]+)"', block)
    return match.group(1) if match else None


def attribute_strings(block, attribute):
    match = re.search(
        r"\b" + re.escape(attribute) + r"\s*=\s*\[([^\]]*)\]", block, re.DOTALL
    )
    if not match:
        return []
    return re.findall(r'"([^"]+)"', match.group(1))


def pretty_category(category):
    labels = {
        "datastructures": "Data structures",
        "dp": "Dynamic programming",
        "graphtheory": "Graph theory",
        "linearalgebra": "Linear algebra",
    }
    return labels.get(category, category.replace("_", " ").title())


def resource_kind(path):
    suffix = Path(path).suffix.lower()
    if suffix in (".pdf", ".pptx", ".key", ".psd", ".png", ".jpg", ".jpeg", ".mp3", ".aif"):
        return suffix[1:].upper()
    return suffix[1:].upper() if suffix else "FILE"


def resource_category_matches(path, category):
    normalized = path.lower()
    if category == "datastructures":
        return "/datastructures/" in normalized or normalized.startswith("slides/datastructures/")
    if category == "graphtheory":
        return "/graphtheory/" in normalized or "/graphs_and_trees/" in normalized
    if category == "dp":
        return "/dynamicprogramming/" in normalized or "dynamic-program" in normalized
    if category == "geometry":
        return "/geometry/" in normalized or "geometry" in Path(path).name.lower()
    if category == "math":
        return "/math/" in normalized or "mathemat" in Path(path).name.lower()
    return False


def words(value):
    return {
        token
        for token in re.findall(r"[a-z0-9]+", value.lower())
        if len(token) > 2
        and token
        not in {
            "the", "and", "for", "with", "from", "adjacency", "algorithm",
            "algorithms", "java", "test", "example", "recursive", "iterative",
        }
    }


def build_catalog():
    algorithms = []
    binaries = []
    tests = []
    file_map = {}

    for source in sorted(MAIN_DIR.rglob("*.java")):
        relative = source.relative_to(ROOT).as_posix()
        file_map[relative] = source
        topic_path = source.relative_to(MAIN_DIR)
        category = topic_path.parts[0] if len(topic_path.parts) > 1 else "other"
        algorithms.append(
            {
                "id": relative,
                "name": source.stem,
                "category": category,
                "categoryLabel": pretty_category(category),
                "package": ".".join(topic_path.parts[:-1]),
                "targets": [],
                "tests": [],
                "related": [],
            }
        )

    for build_file in sorted((ROOT / "src/main").rglob("BUILD*")):
        package = build_file.parent.relative_to(ROOT).as_posix()
        text = build_file.read_text(encoding="utf-8", errors="replace")
        for rule, block in read_rule_blocks(text):
            if rule != "java_binary":
                continue
            name = attribute_string(block, "name")
            if not name:
                continue
            main_class = attribute_string(block, "main_class")
            source_path = None
            if main_class:
                candidate = MAIN_DIR / Path(*main_class.split(".")).with_suffix(".java")
                if candidate.is_file():
                    source_path = candidate.relative_to(ROOT).as_posix()
            if not source_path:
                candidate = build_file.parent / (name + ".java")
                if candidate.is_file():
                    source_path = candidate.relative_to(ROOT).as_posix()
            target = {
                "label": "//" + package + ":" + name,
                "name": name,
                "package": package,
                "mainClass": main_class or "",
                "source": source_path,
            }
            binaries.append(target)
            if source_path:
                for algorithm in algorithms:
                    if algorithm["id"] == source_path:
                        algorithm["targets"].append(target["label"])
                        break

    for build_file in sorted((ROOT / "src/test").rglob("BUILD*")):
        package = build_file.parent.relative_to(ROOT).as_posix()
        text = build_file.read_text(encoding="utf-8", errors="replace")
        for rule, block in read_rule_blocks(text):
            if rule != "java_test":
                continue
            name = attribute_string(block, "name")
            if not name:
                continue
            source_files = []
            for source_name in attribute_strings(block, "srcs"):
                candidate = build_file.parent / source_name
                if candidate.is_file():
                    relative = candidate.relative_to(ROOT).as_posix()
                    source_files.append(relative)
                    file_map[relative] = candidate
            tests.append(
                {
                    "label": "//" + package + ":" + name,
                    "name": name,
                    "package": package,
                    "sources": source_files,
                }
            )

    resources = []
    for folder in (SLIDES_DIR, REFERENCES_DIR):
        if not folder.exists():
            continue
        for resource in sorted(path for path in folder.rglob("*") if path.is_file()):
            relative = resource.relative_to(ROOT).as_posix()
            file_map[relative] = resource
            resources.append(
                {
                    "id": relative,
                    "name": resource.name,
                    "kind": resource_kind(relative),
                    "folder": "Slides" if folder == SLIDES_DIR else "References",
                }
            )

    tests_by_package = {}
    for test in tests:
        tests_by_package.setdefault(test["package"], []).append(test)
    for algorithm in algorithms:
        package = str(
            Path("src/main/java/com/williamfiset/algorithms")
            / Path(*algorithm["package"].split("."))
        )
        test_package = package.replace("src/main/java", "src/test/java")
        package_tests = tests_by_package.get(test_package, [])
        algorithm["tests"] = [
            test["label"]
            for test in package_tests
            if test["name"].removesuffix("Test").lower() == algorithm["name"].lower()
        ]
        category = algorithm["category"]
        algo_words = words(algorithm["name"])
        relevant = []
        for resource in resources:
            if resource["folder"] != "Slides":
                continue
            if Path(resource["id"]).suffix.lower() not in LEARNING_SUFFIXES:
                continue
            path = resource["id"]
            score = len(algo_words & words(Path(path).stem))
            category_match = resource_category_matches(path, category)
            if score or category_match:
                relevant.append((score, category_match, resource))
        relevant.sort(key=lambda item: (item[0], item[1]), reverse=True)
        algorithm["related"] = [
            item[2]["id"] for item in relevant[:4]
        ]

    packages = sorted({test["package"] for test in tests})
    binaries.sort(key=lambda target: target["label"].lower())
    tests.sort(key=lambda test: test["label"].lower())
    algorithms.sort(key=lambda algorithm: (algorithm["category"], algorithm["name"].lower()))
    catalog = {
        "sourceAvailable": bool(algorithms),
        "algorithms": algorithms,
        "binaries": binaries,
        "tests": tests,
        "testPackages": packages,
        "resources": resources,
        "counts": {
            "algorithms": len(algorithms),
            "binaries": len(binaries),
            "tests": len(tests),
            "resources": len(resources),
        },
        "files": file_map,
    }
    return catalog


def get_catalog():
    global catalog_cache
    with catalog_lock:
        if catalog_cache is None:
            catalog_cache = build_catalog()
        return catalog_cache


def append_output(job, text):
    with jobs_lock:
        job["output"] += text
        if len(job["output"]) > MAX_OUTPUT_CHARS:
            job["output"] = "[Earlier output truncated]\n" + job["output"][-MAX_OUTPUT_CHARS:]
        job["updated"] = time.time()


def run_job(job_id, command, input_text, timeout):
    global active_job
    with jobs_lock:
        job = jobs[job_id]
        job["status"] = "running"
    append_output(job, "$ " + " ".join(command) + "\n\n")

    try:
        process = subprocess.Popen(
            command,
            cwd=ROOT,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
        )
    except OSError as error:
        append_output(job, "Could not start Bazel: " + str(error) + "\n")
        with jobs_lock:
            job["status"] = "failed"
            job["exitCode"] = None
            active_job = None
        return

    lines = queue.Queue()

    def read_output():
        try:
            for line in process.stdout:
                lines.put(line)
        finally:
            lines.put(None)

    def write_input():
        try:
            process.stdin.write(input_text)
            process.stdin.flush()
        except (BrokenPipeError, OSError):
            pass
        finally:
            try:
                process.stdin.close()
            except OSError:
                pass

    reader = threading.Thread(target=read_output, daemon=True)
    writer = threading.Thread(target=write_input, daemon=True)
    reader.start()
    writer.start()
    started = time.monotonic()
    finished_reading = False
    timed_out = False
    while not finished_reading or process.poll() is None:
        if time.monotonic() - started > timeout and process.poll() is None:
            timed_out = True
            process.kill()
            append_output(job, "\n[Stopped: command exceeded the dashboard time limit.]\n")
        try:
            line = lines.get(timeout=0.15)
            if line is None:
                finished_reading = True
            else:
                append_output(job, line)
        except queue.Empty:
            pass
    writer.join(timeout=1)
    reader.join(timeout=1)
    exit_code = process.wait()
    if timed_out:
        status = "timed out"
    else:
        status = "passed" if exit_code == 0 else "failed"
    with jobs_lock:
        job["status"] = status
        job["exitCode"] = exit_code
        job["finished"] = time.time()
        active_job = None


def start_job(kind, target=None, input_text=""):
    global active_job
    catalog = get_catalog()
    if not catalog["sourceAvailable"]:
        raise ValueError("The algorithms checkout is not installed. See the README.")
    if kind == "build":
        command = ["bazel", "build", "//src/main/..."]
        label = "Build all main targets"
        timeout = JOB_TIMEOUT_SECONDS
    elif kind == "test-all":
        command = ["bazel", "test", "//src/test/..."]
        label = "Run all tests"
        timeout = JOB_TIMEOUT_SECONDS
    elif kind == "test-package":
        if target not in catalog["testPackages"]:
            raise ValueError("Choose a test package from the catalog.")
        command = ["bazel", "test", "//" + target + ":all"]
        label = "Test package: " + target.rsplit("/", 1)[-1]
        timeout = JOB_TIMEOUT_SECONDS
    elif kind == "test-target":
        allowed = {test["label"] for test in catalog["tests"]}
        if target not in allowed:
            raise ValueError("Choose a test target from the catalog.")
        command = ["bazel", "test", target]
        label = "Test: " + target.rsplit(":", 1)[-1]
        timeout = JOB_TIMEOUT_SECONDS
    elif kind == "run":
        allowed = {binary["label"] for binary in catalog["binaries"]}
        if target not in allowed:
            raise ValueError("Choose an executable from the catalog.")
        command = ["bazel", "run", target]
        label = "Run: " + target.rsplit(":", 1)[-1]
        timeout = 120
    else:
        raise ValueError("Unknown dashboard action.")

    with jobs_lock:
        if active_job is not None:
            raise ValueError("Another Bazel job is already running. Wait for it to finish.")
        job_id = uuid.uuid4().hex[:12]
        job = {
            "id": job_id,
            "label": label,
            "status": "queued",
            "output": "",
            "created": time.time(),
            "exitCode": None,
        }
        jobs[job_id] = job
        active_job = job_id
        while len(jobs) > MAX_JOBS:
            oldest_id = next(iter(jobs))
            if jobs[oldest_id]["status"] in ("queued", "running"):
                break
            del jobs[oldest_id]
    thread = threading.Thread(
        target=run_job,
        args=(job_id, command, input_text, timeout),
        daemon=True,
    )
    thread.start()
    return job_id


class DashboardHandler(BaseHTTPRequestHandler):
    server_version = "DSALearningStudio/2.0"

    def log_message(self, format_string, *args):
        print("%s - %s" % (self.address_string(), format_string % args))

    def send_bytes(self, status, payload, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def send_json(self, status, value):
        payload = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_bytes(status, payload, "application/json; charset=utf-8")

    def send_static(self, relative):
        base = STATIC_DIR.resolve()
        target = (base / relative).resolve()
        if base not in target.parents or not target.is_file():
            self.send_json(404, {"error": "Not found."})
            return
        content_type = STATIC_TYPES.get(target.suffix.lower())
        if not content_type:
            self.send_json(404, {"error": "Not found."})
            return
        self.send_bytes(200, target.read_bytes(), content_type)

    def do_GET(self):
        request = urlsplit(self.path)
        if request.path == "/":
            try:
                payload = INDEX_FILE.read_bytes()
            except OSError as error:
                self.send_json(500, {"error": str(error)})
                return
            self.send_bytes(200, payload, "text/html; charset=utf-8")
            return
        if request.path.startswith("/static/"):
            self.send_static(unquote(request.path[len("/static/"):]))
            return
        if request.path == "/api/catalog":
            catalog = get_catalog()
            self.send_json(
                200,
                {key: value for key, value in catalog.items() if key != "files"},
            )
            return
        if request.path == "/api/job":
            job_id = parse_qs(request.query).get("id", [""])[0]
            with jobs_lock:
                job = jobs.get(job_id)
                if job:
                    job = dict(job)
            if not job:
                self.send_json(404, {"error": "Job not found."})
            else:
                self.send_json(200, job)
            return
        if request.path == "/api/file":
            file_id = parse_qs(request.query).get("path", [""])[0]
            source = get_catalog()["files"].get(file_id)
            if not source:
                self.send_json(404, {"error": "File not in the dashboard catalog."})
                return
            try:
                payload = source.read_bytes()
            except OSError as error:
                self.send_json(404, {"error": str(error)})
                return
            content_type = mimetypes.guess_type(source.name)[0] or "application/octet-stream"
            if source.suffix.lower() in (".java", ".txt", ".md", ".js", ".html"):
                content_type = "text/plain; charset=utf-8"
            self.send_bytes(200, payload, content_type)
            return
        self.send_json(404, {"error": "Not found."})

    def do_POST(self):
        if urlsplit(self.path).path != "/api/run":
            self.send_json(404, {"error": "Not found."})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json(400, {"error": "Invalid request length."})
            return
        if length < 0 or length > MAX_REQUEST_BYTES:
            self.send_json(413, {"error": "Request is too large."})
            return
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(body, dict):
                raise ValueError("Expected a JSON object.")
            kind = body.get("kind")
            target = body.get("target")
            input_text = body.get("input", "")
            if not isinstance(input_text, str):
                raise ValueError("Input must be text.")
            if len(input_text.encode("utf-8")) > MAX_INPUT_BYTES:
                raise ValueError("Input is limited to 64 KB.")
            job_id = start_job(kind, target, input_text)
        except (json.JSONDecodeError, ValueError) as error:
            self.send_json(400, {"error": str(error)})
            return
        self.send_json(202, {"id": job_id})


def main():
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument(
        "--algorithms",
        metavar="DIR",
        help="checkout of williamfiset/algorithms (default: $ALGORITHMS_DIR or ./algorithms)",
    )
    arguments = parser.parse_args()
    if arguments.algorithms:
        set_algorithms_dir(arguments.algorithms)
    server = ThreadingHTTPServer((arguments.host, arguments.port), DashboardHandler)
    print("DSA Learning Studio: http://%s:%d/" % (arguments.host, arguments.port), flush=True)
    if get_catalog()["sourceAvailable"]:
        print("Java source: %s" % ROOT, flush=True)
    else:
        print("Java source not found in %s; lessons and playgrounds still work." % ROOT, flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping dashboard.", flush=True)
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
