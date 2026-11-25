import unittest
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "local-forge-bridge"))
import server
class BridgeSafetyTests(unittest.TestCase):
    def test_safe_output_subfolders(self):
        self.assertTrue(server.safe_subfolder(""))
        self.assertTrue(server.safe_subfolder("video"))
        self.assertTrue(server.safe_subfolder("video/session_1"))
        self.assertFalse(server.safe_subfolder("../outside"))
        self.assertFalse(server.safe_subfolder("video/../../outside"))
        self.assertFalse(server.safe_subfolder("/absolute/path"))
        self.assertFalse(server.safe_subfolder("video/\\\\../outside"))
if __name__ == "__main__":
    unittest.main()