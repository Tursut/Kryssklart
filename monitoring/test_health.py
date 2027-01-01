from contextlib import redirect_stdout
import io
import unittest
from unittest.mock import Mock, patch
from health import APEX, PAGES, check, expected_revision, public_site_ok, search_ok, site_ok, website_checks

KEY = 'z' * 43
SHA = 'a' * 40


def pages():
    headers = {'X-Kryssklart-Revision': SHA, 'X-Robots-Tag': 'noindex, nofollow',
               'Referrer-Policy': 'no-referrer'}
    return [(404, headers, '404'), (200, headers, 'id="query" id="pattern" app.js'),
            (200, dict(headers, **{'Content-Type': 'application/javascript'}), 'code')]


class HealthTest(unittest.TestCase):
    def test_recovery(self):
        pause = Mock()
        read = Mock(side_effect=[TimeoutError(), (200, {}, '{"words":["BOK"]}')])
        self.assertTrue(check('test', lambda: search_ok('example', {}, 'BOK', read), pause))
        pause.assert_called_once_with(15)

    def test_persistent_failure(self):
        for body in ['{}', '{"words":["ALT"]}', '{"words":"BOK"}', 'not json']:
            read = Mock(return_value=(200, {}, body))
            self.assertFalse(check('test', lambda: search_ok('example', {}, 'BOK', read), Mock()))
            self.assertEqual(read.call_count, 2)

    def test_unlisted(self):
        read = Mock(side_effect=pages())
        self.assertTrue(site_ok(PAGES, KEY, SHA, read))
        self.assertEqual([call.args[0] for call in read.call_args_list],
                         [PAGES, PAGES+KEY+'/', PAGES+KEY+'/app.js'])
        for key in ['../', 'z'*42]:
            self.assertFalse(site_ok(PAGES, key, SHA, read))
        self.assertEqual(read.call_count, 3)

    def test_setup_checks_root_and_warns_without_secret(self):
        read = Mock(side_effect=pages())
        out = io.StringIO()
        with redirect_stdout(out):
            self.assertTrue(site_ok(PAGES, '', SHA, read))
            self.assertFalse(site_ok(PAGES, '', SHA, Mock(return_value=(200, {}, 'public'))))
        read.assert_called_once_with(PAGES)
        self.assertIn('::warning::', out.getvalue())

    def test_stale_or_public(self):
        self.assertFalse(site_ok(PAGES, KEY, 'b'*40, Mock(side_effect=pages())))
        self.assertTrue(site_ok(PAGES, KEY, None, Mock(side_effect=pages())))
        for i, status, content in [(0, 200, 'ok'), (0, 404, KEY), (1, 200, 'bad'),
                                   (1, 302, 'redirect'), (2, 404, 'missing')]:
            data = pages()
            data[i] = status, data[i][1], content
            self.assertFalse(site_ok(PAGES, KEY, SHA, Mock(side_effect=data)))
        for header in ['X-Kryssklart-Revision', 'X-Robots-Tag', 'Referrer-Policy', 'Content-Type']:
            data = pages()
            del data[2][1][header]
            self.assertFalse(site_ok(PAGES, KEY, SHA, Mock(side_effect=data)))

    def test_public_homepage(self):
        headers = {'X-Kryssklart-Revision': SHA, 'Referrer-Policy': 'no-referrer'}
        page = (200, dict(headers, **{'Content-Type': 'text/html; charset=utf-8'}),
                f'<link rel="canonical" href="{APEX}"> id="query" id="pattern" src="app.js"')
        script = (200, dict(headers, **{'Content-Type': 'text/javascript'}), 'code')
        read = Mock(side_effect=[page, script])
        self.assertTrue(public_site_ok(SHA, read))
        self.assertEqual([call.args[0] for call in read.call_args_list], [APEX, APEX+'app.js'])
        self.assertFalse(public_site_ok('b'*40, Mock(side_effect=[page, script])))
        for invalid in [(404, page[1], page[2]), (200, page[1], page[2]+'NOINDEX'),
                        (200, page[1], page[2].replace(APEX, PAGES)),
                        (200, {**page[1], 'X-Robots-Tag': 'noindex'}, page[2])]:
            self.assertFalse(public_site_ok(SHA, Mock(side_effect=[invalid, script])))
        for invalid in [page, (200, script[1], ' '), (404, script[1], 'code'),
                        (200, {**script[1], 'X-Kryssklart-Revision': 'b'*40}, 'code')]:
            self.assertFalse(public_site_ok(None, Mock(side_effect=[page, invalid])))

    @patch('health.PUBLIC_SITE', True)
    @patch('health.site_ok')
    @patch('health.public_site_ok', return_value=True)
    def test_public_mode_skips_unlisted_probes(self, public, unlisted):
        self.assertEqual(website_checks(SHA), [True])
        public.assert_called_once_with(SHA)
        unlisted.assert_not_called()

    @patch('health.PUBLIC_SITE', False)
    @patch.dict('os.environ', {'KRYSSKLART_CHECK_APEX': 'true', 'KRYSSKLART_PREVIEW_PATH': KEY})
    @patch('health.site_ok', return_value=True)
    def test_unlisted_mode_checks_both_hosts(self, unlisted):
        self.assertEqual(website_checks(SHA), [True, True])
        self.assertEqual([c.args for c in unlisted.call_args_list], [(PAGES, KEY, SHA), (APEX, KEY, SHA)])

    def test_revision_grace(self):
        with patch('health.time.time', return_value=1000), patch(
                'health.subprocess.check_output', side_effect=[b'401', b'400', SHA]):
            self.assertIsNone(expected_revision())
            self.assertEqual(expected_revision(), SHA)

    def test_errors_do_not_log_path(self):
        out = io.StringIO()
        with redirect_stdout(out):
            self.assertFalse(check('test', Mock(side_effect=OSError(PAGES+KEY)), Mock()))
        self.assertNotIn(KEY, out.getvalue())
