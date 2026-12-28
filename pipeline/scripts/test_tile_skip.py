"""No network or staged data."""
import json
import tempfile
import unittest
import uuid
from pathlib import Path

from tile_skip import require_all, skipped


class SkipListTest(unittest.TestCase):
    def test_the_committed_list_holds_full_overture_ids(self):
        listed = skipped()
        self.assertIn('Phipps Plaza', listed.values())
        for i in listed:
            self.assertEqual(str(uuid.UUID(i)), i)

    def test_duplicates_and_stale_ids_are_errors(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/'skip.json'
            path.write_text(json.dumps({'a': ['x'], 'b': ['x']}))
            with self.assertRaises(ValueError):
                skipped(path)
        require_all({'x': 'a'}, ['x', 'y'])
        with self.assertRaises(ValueError):
            require_all({'x': 'a'}, ['y'])


if __name__ == '__main__':
    unittest.main()
