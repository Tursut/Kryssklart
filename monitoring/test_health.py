import unittest
from unittest.mock import Mock
from health import check


class HealthTest(unittest.TestCase):
    def test_recovery(self):
        pause = Mock()
        read = Mock(side_effect=[TimeoutError(), '{"words":["BOK"]}'])
        self.assertTrue(check('test', '', {}, 'BOK', read, pause))
        pause.assert_called_once_with(15)

    def test_persistent_failure(self):
        for body in ['{}', '{"words":["ALT"]}', '{"words":"BOK"}', 'not json']:
            read = Mock(return_value=body)
            self.assertFalse(check('test', '', {}, 'BOK', read, Mock()))
            self.assertEqual(read.call_count, 2)

    def test_missing_site(self):
        self.assertFalse(check('test', '', None, None, Mock(return_value='error'), Mock()))
