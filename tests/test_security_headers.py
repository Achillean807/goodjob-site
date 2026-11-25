import io
import unittest

import server

# 第 2 輪安全標頭：CSP 只能是 Report-Only；nosniff 的前提是 .js／.css 等 Content-Type 固定正確。


def headers_for(path):
    h = server.MurayamaHandler.__new__(server.MurayamaHandler)
    h.path = path
    h.request_version = "HTTP/1.1"
    h._headers_buffer = []
    h.wfile = io.BytesIO()
    h.end_headers()
    lines = h.wfile.getvalue().decode("latin-1").split("\r\n")
    return dict(line.split(": ", 1) for line in lines if ": " in line)


class SecurityHeadersTest(unittest.TestCase):
    def test_public_pages_send_report_only_csp_and_safe_headers(self):
        for path in ("/", "/works/x", "/services/business-event/", "/sort-hat/"):
            hd = headers_for(path)
            self.assertIn("require-trusted-types-for 'script'", hd["Content-Security-Policy-Report-Only"], path)
            self.assertNotIn("Content-Security-Policy", hd, path)  # 不可有強制版
            self.assertEqual(hd["X-Content-Type-Options"], "nosniff", path)
            self.assertEqual(hd["Referrer-Policy"], "strict-origin-when-cross-origin", path)
            for name in ("Strict-Transport-Security", "X-Frame-Options", "Permissions-Policy"):
                self.assertNotIn(name, hd, path)

    def test_admin_and_quote_skip_csp(self):
        for path in ("/controlcenter/", "/quote/260517/"):
            hd = headers_for(path)
            self.assertNotIn("Content-Security-Policy-Report-Only", hd, path)
            self.assertEqual(hd["X-Content-Type-Options"], "nosniff", path)

    def test_content_types_do_not_depend_on_host(self):
        h = server.MurayamaHandler.__new__(server.MurayamaHandler)
        expect = {"a.js": "text/javascript", "a.css": "text/css", "a.webp": "image/webp", "a.woff2": "font/woff2"}
        for name, ctype in expect.items():
            self.assertEqual(h.guess_type(name), ctype, name)


if __name__ == "__main__":
    unittest.main()
