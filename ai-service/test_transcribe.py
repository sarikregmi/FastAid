import io
import unittest
import wave
from types import SimpleNamespace
from unittest.mock import Mock, patch

import app as service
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
    def setUp(self):
        self.groq_key_patch = patch("app.GROQ_API_KEY", None)
        self.groq_key_patch.start()
        self.addCleanup(self.groq_key_patch.stop)

    def test_returns_timed_segments_and_detected_language(self):
        transcribe = Mock(
            side_effect=[
                (
                    iter(
                        [
                            SimpleNamespace(
                                start=0.25, end=1.5, text=" मेरो पेट दुख्यो "
                            ),
                            SimpleNamespace(start=1.5, end=2.4, text="ज्वरो"),
                        ]
                    ),
                    SimpleNamespace(language="ne"),
                ),
                (
                    iter(
                        [
                            SimpleNamespace(
                                start=0.25, end=1.5, text=" My stomach hurts "
                            ),
                            SimpleNamespace(start=1.5, end=2.4, text="doctor"),
                        ]
                    ),
                    SimpleNamespace(language="ne"),
                ),
            ]
        )
        model = SimpleNamespace(transcribe=transcribe)

        with patch("app._get_whisper_model", return_value=model):
            response = app.test_client().post(
                "/api/transcribe",
                data={"audio": (io.BytesIO(_silent_wav()), "sample.wav"), "lang": "ne"},
                content_type="multipart/form-data",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(transcribe.call_count, 2)
        self.assertEqual(transcribe.call_args_list[0].kwargs["task"], "transcribe")
        self.assertEqual(transcribe.call_args_list[1].kwargs["task"], "translate")
        for call in transcribe.call_args_list:
            self.assertEqual(call.kwargs["beam_size"], 1)
            self.assertFalse(call.kwargs["condition_on_previous_text"])
        self.assertEqual(
            response.get_json(),
            {
                "language": "ne",
                "source_text": "मेरो पेट दुख्यो ज्वरो.",
                "source_segments": [
                    {"start": 0.25, "end": 1.5, "text": "मेरो पेट दुख्यो"},
                    {"start": 1.5, "end": 2.4, "text": "ज्वरो"},
                ],
                "text": "My stomach hurts doctor.",
                "segments": [
                    {"start": 0.25, "end": 1.5, "text": "My stomach hurts"},
                    {"start": 1.5, "end": 2.4, "text": "doctor"},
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

    def test_cuda_inference_failure_falls_back_to_cpu(self):
        gpu_model = Mock()
        gpu_model.transcribe.side_effect = RuntimeError(
            "CUDA runtime library is unavailable"
        )
        cpu_model = Mock()
        previous_model = service._whisper_model
        previous_device = service._whisper_device
        service._whisper_model = None
        service._whisper_device = None
        try:
            with self.assertLogs("app", level="WARNING") as logs:
                with (
                    patch("app.WHISPER_DEVICE", "cuda"),
                    patch("app.WHISPER_MODEL", "DontHash/neptrans-v4-ct2"),
                    patch("app.WHISPER_MODEL_REVISION", "v4.0.0"),
                    patch(
                        "faster_whisper.WhisperModel",
                        side_effect=[gpu_model, cpu_model],
                    ) as whisper_model,
                ):
                    selected = service._get_whisper_model()
            self.assertIs(selected, cpu_model)
            self.assertEqual(service._whisper_device, "cpu")
            self.assertIn("CUDA runtime library is unavailable", logs.output[0])
            self.assertEqual(whisper_model.call_count, 2)
            self.assertEqual(
                whisper_model.call_args_list[0].kwargs["device"],
                "cuda",
            )
            self.assertEqual(
                whisper_model.call_args_list[1].kwargs["device"],
                "cpu",
            )
            for call in whisper_model.call_args_list:
                self.assertEqual(call.args[0], "DontHash/neptrans-v4-ct2")
                self.assertEqual(call.kwargs["revision"], "v4.0.0")
        finally:
            service._whisper_model = previous_model
            service._whisper_device = previous_device

    def test_groq_uses_transcriptions_endpoint_for_english_audio(self):
        groq_response = Mock()
        groq_response.json.return_value = {
            "language": "english",
            "text": "My stomach hurts",
            "segments": [{"start": 0.1, "end": 1.2, "text": "My stomach hurts"}],
        }
        with (
            patch("app.GROQ_API_KEY", "test-token"),
            patch("app.requests.post", return_value=groq_response) as post,
        ):
            response = app.test_client().post(
                "/api/transcribe",
                data={
                    "audio": (io.BytesIO(_silent_wav()), "sample.wav"),
                    "lang": "auto",
                },
                content_type="multipart/form-data",
            )

        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertEqual(result["language"], "english")
        self.assertEqual(result["source_text"], "My stomach hurts.")
        self.assertEqual(result["text"], "My stomach hurts.")
        self.assertEqual(result["segments"][0]["start"], 0.1)
        post.assert_called_once()
        self.assertEqual(
            post.call_args.args[0],
            "https://api.groq.com/openai/v1/audio/transcriptions",
        )
        self.assertEqual(
            post.call_args.kwargs["headers"],
            {"Authorization": "Bearer test-token"},
        )
        self.assertEqual(
            post.call_args.kwargs["data"]["model"], "whisper-large-v3-turbo"
        )
        self.assertEqual(post.call_args.kwargs["data"]["response_format"], "verbose_json")

    def test_groq_translates_non_english_audio_to_english(self):
        transcription = Mock()
        transcription.json.return_value = {
            "language": "nepali",
            "text": "मलाई पेट दुख्यो",
            "segments": [{"start": 0.1, "end": 1.2, "text": "मलाई पेट दुख्यो"}],
        }
        translation = Mock()
        translation.json.return_value = {"text": "My stomach hurts"}
        with (
            patch("app.GROQ_API_KEY", "test-token"),
            patch(
                "app.requests.post", side_effect=[transcription, translation]
            ) as post,
        ):
            result = service._transcribe_bytes(_silent_wav(), "auto", "sample.wav")

        self.assertEqual(
            result,
            {
                "language": "nepali",
                "source_text": "मलाई पेट दुख्यो.",
                "source_segments": [
                    {"start": 0.1, "end": 1.2, "text": "मलाई पेट दुख्यो"}
                ],
                "text": "My stomach hurts.",
                "segments": [],
            },
        )
        self.assertEqual(post.call_count, 2)
        self.assertEqual(
            post.call_args_list[1].args[0],
            "https://api.groq.com/openai/v1/audio/translations",
        )
        self.assertEqual(
            post.call_args_list[1].kwargs["data"],
            {"model": "whisper-large-v3", "response_format": "json"},
        )
