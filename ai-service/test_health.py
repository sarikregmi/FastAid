import unittest
from unittest.mock import patch

import requests

from app import app


class HealthEndpointTests(unittest.TestCase):
    def test_unavailable_ai_components_report_not_ready_without_crashing(self):
        with (
            patch(
                "app.requests.get",
                side_effect=requests.ConnectionError("Ollama is offline"),
            ),
            patch("app.importlib.util.find_spec", return_value=None),
            patch("app.GROQ_API_KEY", None),
        ):
            response = app.test_client().get("/api/ai/health")

        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertEqual(body["service"], "running")
        self.assertEqual(body["components"]["ollama"]["status"], "not ready")
        self.assertEqual(body["components"]["faster-whisper"]["status"], "not ready")


if __name__ == "__main__":
    unittest.main()
