"""Every call to OpenAI, sent through its real library to a stand-in as strict as GPT-6."""
import asyncio
import json
import sys
from pathlib import Path

import httpx
import openai
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from data_processing import smart_document_processor as documents  # noqa: E402
from lib.ai_models import BACKGROUND_MODEL, ROOM_TO_THINK, TUTOR_MODEL  # noqa: E402
from rag_engine import generator  # noqa: E402
from tutoring import assessment_engine  # noqa: E402

ANALYSIS = json.dumps({
    'content_type': 'definition', 'topic': 'Slope', 'difficulty': 'beginner', 'learning_objectives': ['Find slope'],
    'learning_path': [{'step': 1, 'topic': 'Slope'}], 'questions': [{'question_text': 'What is slope?'}],
})


@pytest.fixture
def sent(monkeypatch):
    """What was sent to OpenAI. Set `sent.reply` to change what comes back."""
    class Sent(list):
        reply = 'Rise over run.'

    calls = Sent()

    def answer(request):
        body = json.loads(request.content)
        calls.append(body)
        for refused in ('max_tokens', 'temperature', 'top_p'):
            if refused in body:
                return httpx.Response(400, json={'error': {'message': f"Unsupported parameter: '{refused}'"}})
        return httpx.Response(200, json={
            'id': '1', 'object': 'chat.completion', 'created': 0, 'model': body['model'],
            'choices': [{'index': 0, 'finish_reason': 'length' if not calls.reply else 'stop', 'message': {'role': 'assistant', 'content': calls.reply}}],
        })

    real = openai.OpenAI

    def client(**settings):
        return real(**settings, max_retries=0, http_client=httpx.Client(transport=httpx.MockTransport(answer)))

    monkeypatch.setenv('OPENAI_API_KEY', 'test')
    for module in (openai, generator, assessment_engine):
        monkeypatch.setattr(module, 'OpenAI', client)
    monkeypatch.setattr(assessment_engine, 'get_supabase_client', lambda: None)
    return calls


def test_the_tutor_uses_terra_with_room_to_think(sent):
    assert generator.ResponseGenerator().generate_response('What is slope?', max_tokens=700) == 'Rise over run.'
    assert TUTOR_MODEL == 'gpt-6.1-terra' and sent[0]['model'] == TUTOR_MODEL
    assert sent[0]['max_completion_tokens'] == 700 + ROOM_TO_THINK
    assert sent[0]['reasoning_effort'] == 'low'


def test_an_empty_reply_is_an_error_not_a_blank_message(sent):
    sent.reply = ''
    with pytest.raises(Exception, match='empty'):
        generator.ResponseGenerator().generate_response('What is slope?')


def test_documents_are_analysed_by_luna(sent):
    sent.reply = ANALYSIS
    text = '\n\n'.join(f'The slope of a line is rise over run. Example {n}. ' * 4 for n in range(3))
    maker = documents.DocumentBasedActivityGenerator()
    activity = asyncio.run(maker.generate_activity_from_document(text, {'title': 'Slope'}, {'num_questions': 2, 'difficulty': 'beginner'}))
    assert activity['topics'] == ['Slope'] and len(activity['questions']) == 2
    assert len(sent) >= 6 and {call['model'] for call in sent} == {BACKGROUND_MODEL} == {'gpt-6-luna'}


def test_assessments_and_remediation_reach_terra(sent):
    engine = assessment_engine.AssessmentEngine()
    activities = asyncio.run(engine.generate_remediation_activities('s1', ['Slope']))
    assert activities[0]['concept'] == 'Slope'
    assert [call['model'] for call in sent] == [TUTOR_MODEL]


def test_no_call_skips_the_shared_settings():
    root = Path(__file__).resolve().parent.parent
    for folder in ('api', 'data_processing', 'rag_engine', 'tutoring'):
        for file in (root / folder).rglob('*.py'):
            code = file.read_text()
            calls = code.count('chat.completions.create(')
            assert code.count('**reply_settings(') == calls, file
            assert 'temperature=' not in code, file
