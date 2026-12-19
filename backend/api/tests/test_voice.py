import base64
import io
import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from backend.api.handler import lambda_handler
from backend.api.validation import BadRequest
from backend.api.voice import VoiceSynthesisError, synthesize_voice


class VoiceTests(unittest.TestCase):
    def test_rejects_invalid_inputs(self):
        for body in (
            "not-a-dict",
            {"text": "   "},
            {"text": "a" * 601},
            {"text": "hello", "language": "fr-FR"},
        ):
            with self.assertRaises(BadRequest):
                synthesize_voice(body)

    def test_synthesizes_mp3_with_aditi(self):
        seen = {}

        def fake_synth(**kwargs):
            seen.update(kwargs)
            return {"AudioStream": io.BytesIO(b"ID3-mock-mp3")}

        client = SimpleNamespace(synthesize_speech=fake_synth)
        result = synthesize_voice({"text": "सुबह 7 बजे प्रस्थान करें।", "language": "hi-IN"}, client=client)

        self.assertEqual(seen["VoiceId"], "Aditi")
        self.assertEqual(seen["OutputFormat"], "mp3")
        self.assertEqual(seen["LanguageCode"], "hi-IN")
        self.assertEqual(result["contentType"], "audio/mpeg")
        self.assertEqual(result["provider"], "aws-polly")
        self.assertEqual(base64.b64decode(result["audioBase64"]), b"ID3-mock-mp3")

    def test_raises_voice_error_on_client_failure(self):
        def boom(**_kwargs):
            raise RuntimeError("polly unavailable")

        client = SimpleNamespace(synthesize_speech=boom)
        with self.assertRaises(VoiceSynthesisError):
            synthesize_voice({"text": "नमस्ते"}, client=client)

    def test_handler_routes_post_voice(self):
        fake_res = {
            "audioBase64": base64.b64encode(b"mp3").decode("ascii"),
            "contentType": "audio/mpeg",
            "voiceId": "Aditi",
            "languageCode": "hi-IN",
            "provider": "aws-polly",
        }
        with patch("backend.api.handler.synthesize_voice", return_value=fake_res) as mock_fn:
            resp = lambda_handler(
                {
                    "requestContext": {"http": {"method": "POST"}},
                    "rawPath": "/Prod/voice",
                    "body": json.dumps({"text": "नमस्ते"}),
                },
                None,
            )
        self.assertEqual(resp["statusCode"], 200)
        self.assertEqual(json.loads(resp["body"]), fake_res)
        mock_fn.assert_called_once()
