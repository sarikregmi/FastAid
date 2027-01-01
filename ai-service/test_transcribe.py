import io
import unittest
import wave
from types import SimpleNamespace
from unittest.mock import patch

from app import app


def _silent_wav():
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(16000)
        audio.writeframes(b"\x00\x00" * 16000)
    return buffer.getvalue()


class TranscribeEndpointTests(unittest.TestCase):
    def test_returns_timed_segments_and_detected_language(self):
        model = SimpleNamespace(
            transcribe=lambda *_args, **_kwargs: (
                iter(
                    [
                        SimpleNamespace(start=0.25, end=1.5, text=" Namaste "),
                        SimpleNamespace(start=1.5, end=2.4, text="world"),
                    ]
                ),
                SimpleNamespace(language="en"),
            )
        )

        with patch("app._get_whisper_model", return_value=model):
            response = app.test_client().post(
                "/api/transcribe",
                data={"audio": (io.BytesIO(_silent_wav()), "sample.wav"), "lang": "en"},
                content_type="multipart/form-data",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json(),
            {
                "language": "en",
                "text": "Namaste world",
                "segments": [
                    {"start": 0.25, "end": 1.5, "text": "Namaste"},
                    {"start": 1.5, "end": 2.4, "text": "world"},
                ],
            },
        )

    def test_rejects_unsupported_language(self):
        response = app.test_client().post(
            "/api/transcribe",
            data={"audio": (io.BytesIO(_silent_wav()), "sample.wav"), "lang": "fr"},
            content_type="multipart/form-data",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.get_json(), {"error": "lang must be one of: ne, en, auto."}
        )
