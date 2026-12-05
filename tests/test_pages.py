import re
import struct
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXPECTED_NODE_TESTS = 30
TITLE = 'CoupledPendulumLab - Normal Mode CAD Kit'
DESCRIPTION = 'Interactive offline coupled pendulum studio and printable CAD kit for normal modes, energy exchange, and beat-period analysis.'
REPO = 'coupled-pendulum-lab'


class PagesAndNativeSuiteTest(unittest.TestCase):
    def test_node_suite_passes(self):
        result = subprocess.run(
            ["node", "--test"],
            cwd=ROOT,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            timeout=60,
        )
        output = result.stdout
        self.assertEqual(result.returncode, 0, output)
        passed = re.search(r"^(?:ℹ|#) pass (\d+)$", output, re.MULTILINE)
        failed = re.search(r"^(?:ℹ|#) fail (\d+)$", output, re.MULTILINE)
        self.assertIsNotNone(passed, output)
        self.assertIsNotNone(failed, output)
        self.assertEqual(int(passed.group(1)), EXPECTED_NODE_TESTS)
        self.assertEqual(int(failed.group(1)), 0)

    def test_pages_metadata_and_card(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        base = "https://aariv.xyz/" + REPO + "/"
        image = base + "docs/og-preview.png"
        for text in (
            '<base href="web/">',
            '<meta property="og:title" content="' + TITLE + '">',
            '<meta property="og:description" content="' + DESCRIPTION + '">',
            '<meta property="og:url" content="' + base + '">',
            '<meta property="og:image" content="' + image + '">',
            '<meta name="twitter:card" content="summary_large_image">',
            '<meta name="twitter:image" content="' + image + '">',
        ):
            self.assertIn(text, html)
        header = (ROOT / "docs" / "og-preview.png").read_bytes()[:33]
        self.assertEqual(header[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack(">IIBB", header[16:26]), (1200, 630, 8, 2))

    def test_root_asset_references_resolve(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        asset_base = ROOT / "web"
        refs = re.findall(r'<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"', html)
        self.assertGreaterEqual(len(refs), 7)
        for ref in refs:
            if re.match(r"^[a-z][a-z0-9+.-]*://", ref):
                continue
            self.assertTrue((asset_base / ref).resolve().is_file(), ref)


if __name__ == "__main__":
    unittest.main()
