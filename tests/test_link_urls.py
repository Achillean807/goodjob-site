import unittest
import server


class LinkUrlsTest(unittest.TestCase):
    def test_link_and_trailing_punctuation(self):
        out = server._link_urls("官網 https://one-mercury.com/。")
        self.assertIn('<a href="https://one-mercury.com/" target="_blank" rel="noopener">https://one-mercury.com/</a>。', out)

    def test_plain_text_unchanged(self):
        self.assertEqual(server._link_urls("沒有網址的文字 http://x.com"), "沒有網址的文字 http://x.com")


if __name__ == "__main__":
    unittest.main()
