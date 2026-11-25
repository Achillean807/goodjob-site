import io
import json
import re
import unittest
from unittest import mock

import server

# 後台輸入的標題／描述／圖片網址含 HTML 特殊字元時，SSR 作品頁必須跳脫，不能變成標籤或屬性。
EVIL = '<script>alert(1)</script>"><img src=x onerror=alert(2)>'
ARTICLE = {
    "id": "x1", "slug": "escape-test", "title": "標題" + EVIL, "description": "描述" + EVIL,
    "category": "business", "images": ['https://x/1.webp"onerror="alert(3)'],
    "heroImage": 'https://x/1.webp"onerror="alert(3)', "caseBlocks": {},
}


LD_RE = r'<script type="application/ld\+json">(.*?)</script>'


def strings(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from strings(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from strings(v)


class WorksEscapeTest(unittest.TestCase):
    def assert_jsonld_restores(self, blocks):
        found = False
        for block in blocks:
            self.assertFalse("<" in block, "JSON-LD 內仍有未跳脫的 <")
            found = found or ARTICLE["title"] in strings(json.loads(block))
        self.assertTrue(found, "JSON.parse 後沒有還原出原標題")

    def test_itemlist_jsonld_escapes_lt(self):
        with mock.patch.object(server, "_grouped_works", return_value=[("x", [dict(ARTICLE)])]):
            out = server._render_works_itemlist_jsonld([dict(ARTICLE)])
        self.assert_jsonld_restores(re.findall(LD_RE, out, flags=re.S))

    def test_untrusted_fields_are_escaped(self):
        h = server.MurayamaHandler.__new__(server.MurayamaHandler)
        h.path = "/works/escape-test"
        h.wfile = io.BytesIO()
        h.send_response = lambda *a: None
        h.send_header = lambda *a: None
        h.end_headers = lambda: None
        with mock.patch.object(server, "_load_articles", return_value=[dict(ARTICLE)]):
            h._serve_works_page("escape-test", head_only=False)
        page = h.wfile.getvalue().decode("utf-8")
        # JSON-LD：script 內容不得出現 "<"（一律 003c），每段都能解析，解析後還原成原標題
        blocks = re.findall(LD_RE, page, flags=re.S)
        self.assertEqual(len(blocks), 3, "作品頁應有 3 段 JSON-LD")
        self.assert_jsonld_restores(blocks)
        html = re.sub(LD_RE, "", page, flags=re.S)
        # 用 assertFalse 而非 assertNotIn：失敗時才不會把整頁 HTML 印出來
        self.assertFalse("<script>alert(1)" in html, "標題或描述未跳脫成文字")
        self.assertFalse("<img src=x" in html, "標題或描述未跳脫成文字")
        self.assertFalse('"onerror="alert(3)' in html, "圖片網址未跳脫引號")
        self.assertTrue("&lt;script&gt;alert(1)&lt;/script&gt;" in html, "缺少跳脫後的文字")


if __name__ == "__main__":
    unittest.main()
