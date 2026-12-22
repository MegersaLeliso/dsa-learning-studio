import json
import sys
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server

PACKAGE = "com/williamfiset/algorithms/sorting"
SOURCE = "src/main/java/" + PACKAGE + "/BubbleSort.java"


class QuietHandler(server.DashboardHandler):
    def log_message(self, *args):
        pass


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        server.set_algorithms_dir(self.root)
        self.http = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.base = "http://127.0.0.1:%d" % self.http.server_address[1]

    def tearDown(self):
        self.http.shutdown()
        self.http.server_close()
        self.temp.cleanup()

    def add_checkout(self):
        for kind, rule, name in (("main", "java_binary", "BubbleSort"), ("test", "java_test", "BubbleSortTest")):
            folder = self.root / "src" / kind / "java" / PACKAGE
            folder.mkdir(parents=True)
            (folder / (name + ".java")).write_text("class %s {}" % name)
            (folder / "BUILD").write_text('%s(\n  name = "%s",\n  srcs = ["%s.java"],\n)\n' % (rule, name, name))
        (self.root / "secret.txt").write_text("private")
        server.set_algorithms_dir(self.root)

    def get(self, path):
        with urlopen(self.base + path) as response:
            return response.read()

    def status(self, path, body=None):
        data = None if body is None else json.dumps(body).encode()
        try:
            with urlopen(Request(self.base + path, data=data)) as response:
                return response.status, response.read()
        except HTTPError as error:
            with error:
                return error.code, error.read()

    def test_works_without_checkout(self):
        self.assertIn(b"DSA Learning Studio", self.get("/"))
        self.assertIn(b"CURRICULUM", self.get("/static/curriculum.js"))
        catalog = json.loads(self.get("/api/catalog"))
        self.assertFalse(catalog["sourceAvailable"])
        self.assertEqual(catalog["algorithms"], [])

    def test_run_is_refused_without_checkout(self):
        code, body = self.status("/api/run", {"kind": "build"})
        self.assertEqual(code, 400)
        self.assertIn(b"not installed", body)

    def test_catalog_links_source_to_targets(self):
        self.add_checkout()
        catalog = json.loads(self.get("/api/catalog"))
        self.assertTrue(catalog["sourceAvailable"])
        self.assertEqual(len(catalog["algorithms"]), 1)
        entry = catalog["algorithms"][0]
        self.assertEqual(entry["id"], SOURCE)
        self.assertEqual(entry["targets"], ["//src/main/java/" + PACKAGE + ":BubbleSort"])
        self.assertEqual(entry["tests"], ["//src/test/java/" + PACKAGE + ":BubbleSortTest"])
        self.assertEqual(self.get("/api/file?path=" + SOURCE), b"class BubbleSort {}")

    def test_only_catalogued_files_and_targets_are_allowed(self):
        self.add_checkout()
        for path in ("/api/file?path=secret.txt", "/api/file?path=../server.py", "/static/../server.py", "/static/%2e%2e/server.py"):
            self.assertEqual(self.status(path)[0], 404, path)
        self.assertEqual(self.status("/api/run", {"kind": "run", "target": "//evil:target"})[0], 400)


if __name__ == "__main__":
    unittest.main()
