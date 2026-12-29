"""Which OpenAI models MathMentor uses, and the settings those models need."""
import os
from typing import Any, Dict

# Talks to students and teachers
TUTOR_MODEL = os.getenv("OPENAI_MODEL") or "gpt-6.1-terra"
# Sorts and labels teachers' documents, where cost matters more than style
BACKGROUND_MODEL = os.getenv("OPENAI_BACKGROUND_MODEL") or "gpt-6-luna"

# The models think before they answer, and that counts towards the limit on a reply.
# Without room for it, a reply can come back empty.
ROOM_TO_THINK = 2000


def reply_settings(max_tokens: int) -> Dict[str, Any]:
    """
    Settings for a chat completion whose reply is at most about max_tokens long.
    GPT-6 models refuse max_tokens and may refuse temperature, so neither is sent.
    """
    return {
        "reasoning_effort": "low",
        "max_completion_tokens": max_tokens + ROOM_TO_THINK,
    }
