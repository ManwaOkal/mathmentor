"""Tests for teaching from the teacher's notes. Uses a fake database, tutor and embeddings."""
import copy
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from api.routers import student, teacher  # noqa: E402
from tutoring import notes  # noqa: E402

WORDS = ['strip', 'derivative', 'matrix', 'limit']


def meaning(text):
    """A stand-in embedding: how often each word appears."""
    return [text.lower().count(word) for word in WORDS]


class Query:
    def __init__(self, world, table):
        self.world, self.table = world, table
        self.tests, self.count, self.new, self.one, self.sort = [], None, None, False, None

    def select(self, *_): return self
    def order(self, key, **_): self.sort = key; return self
    def limit(self, count): self.count = count; return self
    def eq(self, key, value): self.tests.append(lambda row: row.get(key) == value); return self
    def in_(self, key, values): self.tests.append(lambda row: row.get(key) in values); return self
    def single(self): self.one = True; return self
    def update(self, _): return self
    def insert(self, rows): self.new = rows; return self

    def execute(self):
        if self.table in self.world['broken']:
            raise RuntimeError(f'{self.table} is down')
        rows = self.world['database'].setdefault(self.table, [])
        if self.new is not None:
            found = self.new if isinstance(self.new, list) else [self.new]
            rows.extend(found)
        else:
            found = [row for row in rows if all(test(row) for test in self.tests)]
            if self.sort and self.table == 'document_chunks':
                found.sort(key=lambda row: row[self.sort])
            found = found[:self.count]
        found = copy.deepcopy(found)
        return type('Result', (), {'data': (found[0] if found else None) if self.one else found})()


class Search:
    def __init__(self, world, name, options):
        self.world, self.name, self.options = world, name, options

    def execute(self):
        assert self.name == 'match_document_chunks'
        self.world['searches'].append(self.options)
        wanted, matches = self.options['query_embedding'], []
        for chunk in self.world['database']['document_chunks']:
            has = meaning(chunk['content'])
            size = (sum(a * a for a in wanted) * sum(b * b for b in has)) ** 0.5
            score = sum(a * b for a, b in zip(wanted, has)) / size if size else 0
            if chunk['document_id'] == self.options['p_document_id'] and score >= self.options['match_threshold']:
                matches.append({**chunk, 'similarity': score})
        matches.sort(key=lambda match: match['similarity'], reverse=True)
        return type('Result', (), {'data': matches[:self.options['match_count']]})()


def chunks(document_id, contents):
    return [{'document_id': document_id, 'chunk_index': index, 'content': content} for index, content in enumerate(contents)]


LONG = ['Filler about nothing much. ' * 20] * 30 + ['Thin each strip to improve the estimate.', 'The derivative is a slope.', 'Every strip has a height.']


@pytest.fixture
def world(monkeypatch):
    """A lesson taught from one short document, and a tutor that records what it is asked."""
    world = {
        'broken': set(), 'searches': [], 'prompts': [], 'embedded': [], 'reply': 'Hello',
        'database': {
            'learning_activities': [{
                'activity_id': 'a1', 'teacher_id': 't1', 'title': 'Areas', 'activity_type': 'conversational', 'description': 'Use strips.',
                'difficulty': 'intermediate', 'knowledge_source_mode': 'TEACHER_DOCS',
                'settings': {'topic': 'Areas', 'lesson_plan': {'steps': ['Draw a strip', 'Add them up'], 'author': 'teacher'}},
            }],
            'student_activities': [{'student_activity_id': 's1', 'activity_id': 'a1', 'student_id': 's1'}],
            'activity_documents': [{'activity_id': 'a1', 'document_id': 'd1', 'is_active': True}],
            'teacher_documents': [
                {'document_id': 'd1', 'teacher_id': 't1', 'title': 'lec20', 'status': 'ready'},
                {'document_id': 'd2', 'teacher_id': 't2', 'title': 'Not theirs', 'status': 'ready'},
            ],
            'document_chunks': chunks('d1', ['First, draw.', 'Then add the strip areas.']) + chunks('d2', ['Secret strip notes.']),
        },
    }

    class Tutor:
        def generate_response(self, prompt, **_):
            world['prompts'].append(prompt)
            return world['reply']

    class Embedder:
        def generate_embeddings_batch(self, texts):
            if 'embeddings' in world['broken']:
                raise RuntimeError('OpenAI is down')
            world['embedded'].append(texts)
            return [meaning(text) for text in texts]

    client = type('DB', (), {'table': lambda _, name: Query(world, name), 'rpc': lambda _, name, options: Search(world, name, options)})
    app = FastAPI()
    for router in (student, teacher):
        app.include_router(router.router)
        monkeypatch.setattr(router, 'get_supabase_client', lambda: client())
        monkeypatch.setattr(router, 'ResponseGenerator', Tutor)
    monkeypatch.setattr(notes, 'EmbeddingGenerator', Embedder)
    app.dependency_overrides[student.get_current_student] = lambda: {'id': 's1', 'role': 'student'}
    app.dependency_overrides[teacher.get_current_teacher] = lambda: {'id': 't1', 'role': 'teacher'}
    world['client'] = TestClient(app)
    return world


def ask(world, message='Why?', **extra):
    body = {'activity_id': 'a1', 'student_input': message, 'current_phase': 'teach', 'conversation_history': [], 'current_step': 0, **extra}
    response = world['client'].post('/api/student/activities/phase-response', json=body)
    assert response.status_code == 200, response.text
    return world['prompts'][-1]


def in_notes(prompt):
    return prompt.split('<notes>')[1].split('</notes>')[0].strip()


def test_short_notes_are_used_whole_without_a_search(world):
    prompt = ask(world)
    assert in_notes(prompt) == 'From "lec20":\n\nFirst, draw.\n\nThen add the strip areas.'
    assert 'complete notes' in prompt and world['embedded'] == []
    # The form of the lesson block has to stay the last thing the tutor reads
    assert prompt.index('</notes>') < prompt.index("LESSON PLAN (follow") < prompt.index('```lesson')


@pytest.mark.parametrize('phase', ['introduction', 'teach', 'practice', 'evaluate', 'other'])
def test_every_part_of_the_lesson_gets_the_notes(world, phase):
    assert 'First, draw.' in ask(world, current_phase=phase)


def test_a_page_opened_before_lesson_plans_still_gets_the_notes(world):
    assert 'First, draw.' in ask(world, current_step=None)


def test_long_notes_are_searched_by_message_and_lesson_step(world):
    world['database']['document_chunks'] = chunks('d1', LONG)
    prompt = ask(world, 'Can you explain what a derivative is please?')
    assert in_notes(prompt) == 'From "lec20":\n\nThin each strip to improve the estimate.\n\nThe derivative is a slope.\n\nEvery strip has a height.'
    assert 'There may be more' in prompt
    assert world['embedded'] == [['Can you explain what a derivative is please?', 'Areas: Draw a strip']]


def test_a_short_answer_is_searched_with_the_question_it_answers(world):
    world['database']['document_chunks'] = chunks('d1', LONG)
    history = [{'role': 'assistant', 'content': 'What is the derivative?'}, {'role': 'user', 'content': '2x'}]
    ask(world, '2x', conversation_history=history)
    assert world['embedded'][0][0] == 'What is the derivative?\n2x'


def test_the_tutor_is_told_when_nothing_matches(world):
    world['database']['document_chunks'] = chunks('d1', LONG[:30])
    assert in_notes(ask(world, 'How do I multiply a matrix by another?')).startswith('(Nothing in the notes matches')


def test_a_failed_search_uses_how_the_notes_begin(world):
    world['database']['document_chunks'] = chunks('d1', ['The start.'] + LONG)
    world['broken'].add('embeddings')
    assert 'The start.' in ask(world)


@pytest.mark.parametrize('table', ['activity_documents', 'teacher_documents', 'document_chunks'])
def test_the_lesson_goes_on_if_the_notes_cannot_be_read(world, table):
    world['broken'].add(table)
    assert '<notes>' not in ask(world)


def test_lessons_from_general_knowledge_do_not_use_notes(world):
    world['database']['learning_activities'][0]['knowledge_source_mode'] = 'GENERAL'
    assert '<notes>' not in ask(world)


def test_only_ready_documents_of_this_teacher_are_used(world):
    world['database']['activity_documents'].append({'activity_id': 'a1', 'document_id': 'd2', 'is_active': True})
    assert 'Secret' not in ask(world)
    world['database']['teacher_documents'][0]['status'] = 'processing'
    assert '<notes>' not in ask(world)


def create(world, **extra):
    body = {'topic': 'Areas', 'title': 'Areas', 'description': 'Use strips.', 'knowledge_source_mode': 'TEACHER_DOCS', 'document_ids': ['d1'], **extra}
    response = world['client'].post('/api/teacher/activities/conversational', json=body)
    assert response.status_code == 200, response.text
    return world['database']['learning_activities'][-1]['settings'].get('lesson_plan')


def test_a_new_lesson_plan_is_drafted_from_the_notes(world):
    world['reply'] = '1. Draw a strip\n2. Add the strips'
    assert create(world) == {'steps': ['Draw a strip', 'Add the strips'], 'author': 'mathmentor'}
    assert 'Then add the strip areas.' in world['prompts'][-1]


def test_a_new_lesson_still_gets_a_plan_if_its_notes_cannot_be_read(world):
    world['reply'] = '1. Draw a strip'
    world['broken'].add('document_chunks')
    assert create(world)['steps'] == ['Draw a strip']


def test_an_older_lesson_gets_a_plan_from_its_notes(world):
    del world['database']['learning_activities'][0]['settings']['lesson_plan']
    world['reply'] = '1. Draw a strip'
    plan = world['client'].get('/api/student/activities/a1/lesson-plan').json()['lesson_plan']
    assert plan['steps'] == ['Draw a strip'] and 'First, draw.' in world['prompts'][-1]
