"""Tests for lesson plans, pictures and answer choices. Uses a fake database and tutor."""
import copy
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from api.routers import student, teacher  # noqa: E402
from tutoring.lesson import (  # noqa: E402
    clamp_step, clean_choices, clean_diagram, clean_graph, clean_steps, lesson_instructions, make_plan, read_plan, split_reply,
)

PLAN = make_plan(['Estimate with strips', 'Make strips thinner', 'Integrate'], by_teacher=True)


def block(body: str) -> str:
    return f'Nice thinking!\n\n```lesson\n{body}\n```'


# ---------- The plan ----------

def test_steps_are_tidied():
    assert clean_steps(['1. Estimate', '  ', '- Integrate  it', 'Step 3: Explain', 7]) == ['Estimate', 'Integrate it', 'Explain']
    assert len(clean_steps([f'Do {n}' for n in range(20)])) == 6
    assert len(clean_steps(['a' * 500])[0]) == 80
    assert clean_steps('not a list') == []


def test_step_text_starting_with_a_number_is_kept():
    assert clean_steps(['3 strips first', '2x + 1 = 5']) == ['3 strips first', '2x + 1 = 5']


def test_plan_is_read_from_settings():
    assert read_plan({'lesson_plan': PLAN}) == PLAN
    assert read_plan('{"lesson_plan": {"steps": ["A"], "author": "mathmentor"}}') == {'steps': ['A'], 'author': 'mathmentor'}
    for missing in (None, {}, 'junk', {'lesson_plan': None}, {'lesson_plan': {'steps': []}}):
        assert read_plan(missing) is None


# ---------- The tutor's reply ----------

def test_reply_is_separated_from_its_block():
    text, lesson = split_reply(
        block('{"step": 2, "graph": {"fn": "x^2", "from": 0, "to": 3, "shade": [0, 3], "strips": 6}, "choices": ["4", "8/3"]}'), PLAN, 0
    )
    assert text == 'Nice thinking!'
    assert lesson == {
        'lesson_step': 1,
        'graph': {'fn': 'x^2', 'from': 0, 'to': 3, 'shade': [0, 3], 'strips': 6},
        'diagram': None,
        'choices': ['4', '8/3'],
    }


@pytest.mark.parametrize('reply', [
    'Just words.', 'Just words.\n```lesson\n{"step": 2, "gra', 'Just words.\n```lesson\nnot json\n```', 'Just words.\n```lesson\n[1]\n```',
])
def test_reply_survives_a_missing_or_broken_block(reply):
    text, lesson = split_reply(reply, PLAN, 1)
    assert text == 'Just words.'
    assert lesson == {'lesson_step': 1, 'graph': None, 'diagram': None, 'choices': None}


@pytest.mark.parametrize('proposed, current, expected', [
    (1, 0, 0), (2, 0, 1), (3, 0, 1), (99, 0, 1), (1, 2, 2), (4, 2, 3), (99, 3, 3), ('"2"', 0, 0), ('null', 1, 1), ('true', 1, 1),
])
def test_steps_move_forward_one_at_a_time(proposed, current, expected):
    assert split_reply(block(f'{{"step": {proposed}}}'), PLAN, current)[1]['lesson_step'] == expected


def test_no_step_without_a_plan():
    assert split_reply(block('{"step": 2}'), None, 0)[1]['lesson_step'] is None


@pytest.mark.parametrize('graph', [
    None, 'x^2', {'fn': 'x^2'}, {'fn': 'x^2', 'from': 3, 'to': 0}, {'fn': 'alert(1)+x', 'from': 0, 'to': 1},
    {'fn': 'x.constructor', 'from': 0, 'to': 1}, {'fn': '5', 'from': 0, 'to': 1}, {'fn': 'x' * 200, 'from': 0, 'to': 1},
    {'fn': 'x', 'from': 0, 'to': float('inf')}, {'fn': 'x', 'from': True, 'to': 5},
])
def test_unusable_graphs_are_dropped(graph):
    assert clean_graph(graph) is None


def test_bad_graph_details_are_dropped_but_the_graph_is_kept():
    graph = {'fn': '2sin(x)', 'from': 0, 'to': 3, 'shade': [2, 9], 'strips': 5000, 'show_total': True, 'colour': 'red'}
    assert clean_graph(graph) == {'fn': '2sin(x)', 'from': 0, 'to': 3}


def test_several_curves_can_be_compared():
    graph = {'fn': 'exp(-x^2)', 'from': -3, 'to': 4, 'label': 'before', 'also': [{'fn': 'exp(-(x-1)^2)', 'label': 'after'}, {'fn': 'hack(x)'}, {'fn': 'x'}, {'fn': 'x^3'}]}
    assert clean_graph(graph) == {**graph, 'also': [{'fn': 'exp(-(x-1)^2)', 'label': 'after'}, {'fn': 'x'}]}


TRIANGLE = {'type': 'shape', 'points': {'A': [0, 0], 'B': [4, 0], 'C': [0, 3]}, 'sides': [['A', 'B', '4'], ['A', 'C', 3], ['B', 'C']], 'right_angle': 'A'}


def test_diagrams_that_can_be_drawn():
    assert clean_diagram({'type': 'flow', 'boxes': ['Prior', 'See  data', 'Posterior'], 'color': 'red'}) == {'type': 'flow', 'boxes': ['Prior', 'See data', 'Posterior']}
    bars = {'type': 'bars', 'title': 'Heads', 'labels': [0, 1, 2], 'values': [0.25, 0.5, 0.25]}
    assert clean_diagram(bars) == {**bars, 'labels': ['0', '1', '2']}
    line = {'type': 'line', 'from': -5, 'to': 5, 'marks': [{'at': 2, 'label': 'x'}, {'at': 90}, {'at': 0}], 'shade': [2, 5]}
    assert clean_diagram(line) == {**line, 'marks': [{'at': 2, 'label': 'x'}, {'at': 0}]}
    assert clean_diagram(TRIANGLE) == {**TRIANGLE, 'sides': [{'ends': ['A', 'B'], 'label': '4'}, {'ends': ['A', 'C'], 'label': '3'}, {'ends': ['B', 'C']}]}
    circle = {'type': 'shape', 'points': {'O': [0, 0]}, 'circle': {'center': 'O', 'radius': 3}}
    assert clean_diagram(circle) == circle
    solid = {'type': 'solid', 'fn': 'sqrt(x)', 'from': 0, 'to': 4}
    assert clean_diagram({**solid, 'show_total': True}) == solid
    assert clean_diagram({**solid, 'disks': 8, 'show_total': True}) == {**solid, 'disks': 8, 'show_total': True}
    assert clean_diagram({**solid, 'disks': 900}) == solid


@pytest.mark.parametrize('diagram', [
    None, [], 'flow', {}, {'type': ['flow']}, {'type': 'photo'}, {'type': 'flow'}, {'type': 'flow', 'boxes': ['One']}, {'type': 'flow', 'boxes': ['One', '\\frac']},
    {'type': 'flow', 'boxes': 'ab'}, {'type': 'bars', 'labels': ['a', 'b'], 'values': [1]}, {'type': 'bars', 'labels': ['a', 'b'], 'values': [1, -1]},
    {'type': 'bars', 'labels': ['a', 'b'], 'values': [0, 0]}, {'type': 'bars', 'labels': ['a', 'b'], 'values': [1, 'x']}, {'type': 'line', 'from': 0, 'to': 5},
    {'type': 'line', 'from': 5, 'to': 0, 'shade': [1, 2]}, {**TRIANGLE, 'points': []}, {**TRIANGLE, 'points': {'A': [0, 0]}}, {**TRIANGLE, 'sides': []},
    {**TRIANGLE, 'sides': [['A', 'A']]}, {**TRIANGLE, 'sides': [[{}, 'B']]}, {**TRIANGLE, 'points': {'A': [0, 0], 'B': [4, None]}},
    {'type': 'solid', 'fn': 'run(x)', 'from': 0, 'to': 4}, {'type': 'solid', 'fn': 'x', 'from': 4, 'to': 4}, {'type': 'solid', 'fn': 'x', 'from': 0},
    {'type': 'shape', 'points': {'O': [0, 0]}, 'circle': {'center': 'O', 'radius': 0}}, {'type': 'shape', 'points': {'O': [0, 0]}, 'circle': {'center': [], 'radius': 1}},
])
def test_diagrams_that_cannot_be_drawn_are_dropped(diagram):
    assert clean_diagram(diagram) is None


def test_a_lost_student_gets_a_picture_and_the_basics():
    for plan in (PLAN, None):
        told = lesson_instructions(plan, 0)
        assert 'IF THE STUDENT IS LOST' in told and 'most replies need none' in told and 'when the student asks for a picture' in told


def test_a_point_can_ride_along_the_curve():
    graph = {'fn': 'x^3 - 3x', 'from': -2, 'to': 2}
    assert clean_graph({**graph, 'move': 'slope'}) == {**graph, 'move': 'slope'}
    assert clean_graph({**graph, 'move': 'sideways'}) == graph


def test_choices():
    assert clean_choices(['$4$', 8, '4', ' 8/3 ']) == ['4', '8', '8/3']
    assert clean_choices(['\\frac{8}{3}', '4']) is None
    assert clean_choices(['only one']) is None
    assert len(clean_choices(list('abcdef'))) == 4


def test_step_from_the_browser_is_limited_to_the_plan():
    assert [clamp_step(step, PLAN) for step in (None, -5, 1, 3, 40)] == [0, 0, 1, 3, 3]
    assert clamp_step(2, None) == 0


def test_instructions_cover_every_step_and_no_plan():
    for step in range(len(PLAN['steps']) + 1):
        assert "TEACHER'S LESSON PLAN" in lesson_instructions(PLAN, step)
    assert 'PLAN' not in lesson_instructions(None, 0)


# ---------- The API ----------

class Query:
    def __init__(self, database, table):
        self.database, self.table = database, table
        self.filters, self.change, self.new, self.one = {}, None, None, False

    def select(self, *_): return self
    def order(self, *_, **__): return self
    def limit(self, *_): return self
    def in_(self, *_): return self
    def delete(self): self.change = {}; return self
    def eq(self, key, value): self.filters[key] = value; return self
    def single(self): self.one = True; return self
    def update(self, change): self.change = change; return self
    def insert(self, row): self.new = row; return self

    def execute(self):
        rows = self.database.setdefault(self.table, [])
        if self.new is not None:
            added = self.new if isinstance(self.new, list) else [self.new]
            rows.extend(added)
            found = added
        else:
            found = [row for row in rows if all(row.get(key) == value for key, value in self.filters.items())]
            for row in found if self.change else []:
                row.update(self.change)
        data = copy.deepcopy(found)
        return type('Result', (), {'data': (data[0] if data else None) if self.one else data})()


@pytest.fixture
def world(monkeypatch):
    """A signed-in user, one lesson, and a tutor that says whatever the test sets."""
    database = {
        'learning_activities': [{
            'activity_id': 'a1', 'teacher_id': 'u1', 'title': 'Area Under a Curve', 'activity_type': 'conversational',
            'description': 'Start with strips, then integrate.', 'difficulty': 'intermediate',
            'settings': {'topic': 'Definite integrals', 'lesson_plan': PLAN},
        }],
        'student_activities': [{'student_activity_id': 's1', 'activity_id': 'a1', 'student_id': 'u1', 'metadata': {}}],
    }
    state = {'reply': 'Hello', 'prompts': [], 'database': database}

    class Tutor:
        def generate_response(self, prompt, **_):
            state['prompts'].append(prompt)
            if isinstance(state['reply'], Exception):
                raise state['reply']
            return state['reply']

    app = FastAPI()
    for router in (student, teacher):
        app.include_router(router.router)
        monkeypatch.setattr(router, 'get_supabase_client', lambda: type('DB', (), {'table': lambda _, name: Query(database, name)})())
        monkeypatch.setattr(router, 'ResponseGenerator', Tutor)
    app.dependency_overrides[student.get_current_student] = lambda: {'id': 'u1', 'role': 'student'}
    app.dependency_overrides[teacher.get_current_teacher] = lambda: {'id': 'u1', 'role': 'teacher'}
    state['client'] = TestClient(app)
    return state


def ask(world, **extra):
    body = {'activity_id': 'a1', 'student_input': 'Why?', 'current_phase': 'teach', 'conversation_history': [], **extra}
    response = world['client'].post('/api/student/activities/phase-response', json=body)
    assert response.status_code == 200, response.text
    return response.json()


def settings(world):
    return world['database']['learning_activities'][0]['settings']


def test_chat_follows_the_plan(world):
    world['reply'] = block('{"step": 3, "graph": {"fn": "x^2", "from": 0, "to": 3}, "choices": ["8", "9"]}')
    answer = ask(world, current_step=1)
    assert answer['response'] == 'Nice thinking!'
    assert (answer['lesson_step'], answer['graph']['fn'], answer['choices']) == (2, 'x^2', ['8', '9'])
    assert 'The student is on step 2: "Make strips thinner"' in world['prompts'][0]


def test_chat_still_works_for_a_page_opened_before_the_update(world):
    answer = ask(world)
    assert answer['response'] == 'Hello' and answer['next_phase'] == 'teach'
    assert answer['lesson_step'] is None and 'lesson' not in world['prompts'][0].lower()


def test_chat_works_without_a_plan(world):
    del settings(world)['lesson_plan']
    assert ask(world, current_step=4)['lesson_step'] is None


def test_older_lessons_get_a_draft_once(world):
    del settings(world)['lesson_plan']
    world['reply'] = '1. Estimate with strips\n2. Integrate $x^2$\n'
    url = '/api/student/activities/a1/lesson-plan'
    first = world['client'].get(url).json()
    assert first == {'lesson_plan': {'steps': ['Estimate with strips', 'Integrate x^2'], 'author': 'mathmentor'}}
    assert settings(world)['topic'] == 'Definite integrals'
    assert world['client'].get(url).json() == first and len(world['prompts']) == 1


def test_a_failed_draft_does_not_break_the_lesson(world):
    del settings(world)['lesson_plan']
    world['reply'] = RuntimeError('tutor is down')
    response = world['client'].get('/api/student/activities/a1/lesson-plan')
    assert response.status_code == 200 and response.json() == {'lesson_plan': None}
    assert 'lesson_plan' not in settings(world)


def test_plan_is_private_to_assigned_students(world):
    world['database']['student_activities'].clear()
    assert world['client'].get('/api/student/activities/a1/lesson-plan').status_code == 404


def create(world, **extra):
    body = {'title': 'Volumes', 'topic': 'Integration', 'description': 'Spin a curve.', **extra}
    response = world['client'].post('/api/teacher/activities/conversational', json=body)
    assert response.status_code == 200, response.text
    return world['database']['learning_activities'][-1]['settings'].get('lesson_plan')


def test_teachers_own_plan_is_saved(world):
    assert create(world, lesson_plan_steps=['1. Draw the curve', '', 'Add the discs']) == {
        'steps': ['Draw the curve', 'Add the discs'], 'author': 'teacher',
    }


def test_plan_is_drafted_when_the_teacher_leaves_it_out(world):
    world['reply'] = 'Draw the curve\nAdd the discs'
    assert create(world)['author'] == 'mathmentor'
    world['reply'] = RuntimeError('tutor is down')
    assert create(world) is None


def test_teacher_can_edit_or_clear_the_plan(world):
    def save(plan):
        body = {'title': 'T', 'activity_type': 'conversational', 'settings': {'topic': 'Definite integrals', 'lesson_plan': plan}}
        response = world['client'].put('/api/teacher/activities/a1', json=body)
        assert response.status_code == 200, response.text
        return settings(world)
    assert save({'steps': [' 1) New step '], 'author': 'teacher'})['lesson_plan'] == {'steps': ['New step'], 'author': 'teacher'}
    assert save(None) == {'topic': 'Definite integrals'}
