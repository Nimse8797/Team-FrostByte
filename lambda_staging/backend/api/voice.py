"""Amazon Polly speech synthesis helper for Hindi/English trip summaries."""
import base64
import os

from .validation import BadRequest

MAX_TEXT_LENGTH = 600
VOICES = {
    "hi-IN": "Aditi",
    "en-IN": "Aditi",
}


class VoiceSynthesisError(Exception):
    pass


def synthesize_voice(body, client=None):
    """Validate payload and call Amazon Polly SynthesizeSpeech (Aditi MP3)."""
    if not isinstance(body, dict):
        raise BadRequest("Body must be a JSON object.")

    raw_text = body.get("text")
    if not isinstance(raw_text, str) or not raw_text.strip():
        raise BadRequest("text is required and must be a non-empty string.")
    text = raw_text.strip()
    if len(text) > MAX_TEXT_LENGTH:
        raise BadRequest(f"text must be at most {MAX_TEXT_LENGTH} characters.")

    language = body.get("language") or "hi-IN"
    if language not in VOICES:
        raise BadRequest("language must be hi-IN or en-IN.")
    voice_id = VOICES[language]

    if client is None:
        import boto3
        from botocore.config import Config

        client = boto3.client(
            "polly",
            region_name=os.getenv("AWS_REGION", "ap-south-1"),
            config=Config(connect_timeout=2, read_timeout=6, retries={"max_attempts": 1}),
        )

    try:
        res = client.synthesize_speech(
            Text=text,
            OutputFormat="mp3",
            VoiceId=voice_id,
            LanguageCode=language,
        )
        stream = res.get("AudioStream")
        audio_bytes = stream.read() if stream is not None else b""
        if stream is not None and hasattr(stream, "close"):
            stream.close()
    except Exception as exc:
        raise VoiceSynthesisError(f"Amazon Polly request failed: {type(exc).__name__}") from exc

    if not audio_bytes:
        raise VoiceSynthesisError("Amazon Polly returned an empty audio stream.")

    return {
        "audioBase64": base64.b64encode(audio_bytes).decode("ascii"),
        "contentType": "audio/mpeg",
        "voiceId": voice_id,
        "languageCode": language,
        "provider": "aws-polly",
    }
