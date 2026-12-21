import unittest
from policy import eligible, EXPECTED
class InventoryTests(unittest.TestCase):
    def setUp(self):
        self.keys=list(EXPECTED["objects"])
    def test_eligible(self):
        self.assertEqual(eligible(self.keys),["backups/2026-12-01.age"])
    def test_after(self):
        self.assertEqual(eligible(self.keys[1:],True),[])
    def test_unknown(self):
        with self.assertRaises(ValueError): eligible(self.keys+["backups/unexpected.age"])
    def test_missing(self):
        with self.assertRaises(ValueError): eligible(self.keys[:-1])
    def test_duplicate(self):
        with self.assertRaises(ValueError): eligible(self.keys+[self.keys[0]])
if __name__=="__main__": unittest.main()
