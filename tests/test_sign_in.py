"""Tests that only sign-ins Supabase confirms are accepted. Uses a stand-in for Supabase."""
import asyncio
import sys
from pathlib import Path

import httpx
import jwt
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from api import main  # noqa: E402
from api.routers import student, teacher  # noqa: E402
from lib import jwt_verify  # noqa: E402

TEACHER_ID = '11111111-1111-4111-8111-111111111111'
STUDENT_ID = '22222222-2222-4222-8222-222222222222'


def token(user_id, role, signed_with):
    return jwt.encode({'sub': user_id, 'user_metadata': {'role': role}, 'exp': 4102444800}, signed_with.ljust(32, '.'), algorithm='HS256')


REAL_TEACHER = token(TEACHER_ID, 'teacher', 'supabase')
REAL_STUDENT = token(STUDENT_ID, 'student', 'supabase')
FORGED = [
    token(TEACHER_ID, 'teacher', 'someone else'),
    jwt.encode({'sub': TEACHER_ID, 'user_metadata': {'role': 'teacher'}}, None, algorithm='none'),
    TEACHER_ID, STUDENT_ID, 'a.b.c', 'é.é.é', '',
]


@pytest.fixture
def supabase(monkeypatch):
    """Supabase's sign-in check. Set `state['down']` to make it fail."""
    state = {'asked': [], 'down': None}
    users = {
        REAL_TEACHER: {'id': TEACHER_ID, 'email': 't@example.com', 'app_metadata': {'role': 'teacher'}, 'user_metadata': {}},
        # Students can write anything they like in user_metadata
        REAL_STUDENT: {'id': STUDENT_ID, 'email': 's@example.com', 'app_metadata': {'provider': 'email'}, 'user_metadata': {'role': 'teacher'}},
    }

    state['users'] = users

    def answer(request):
        assert str(request.url) == 'https://project.example/auth/v1/user' and request.headers['apikey'] == 'server key'
        sent = request.headers['authorization'].removeprefix('Bearer ')
        state['asked'].append(sent)
        if state['down'] == 'network':
            raise httpx.ConnectError('no route')
        if state['down']:
            return httpx.Response(state['down'], text='oops')
        return httpx.Response(200, json=users[sent]) if sent in users else httpx.Response(403, json={'error_code': 'bad_jwt'})

    client = httpx.Client(transport=httpx.MockTransport(answer))
    monkeypatch.setattr(jwt_verify.httpx, 'get', client.get)
    monkeypatch.setattr(jwt_verify, '_remembered', {})
    monkeypatch.setenv('SUPABASE_URL', 'https://project.example/')
    monkeypatch.setenv('SUPABASE_SERVICE_ROLE_KEY', 'server key')
    return state


@pytest.fixture
def site(monkeypatch):
    app = FastAPI()

    @app.get('/student')
    def as_student(user: dict = student.Depends(student.get_current_student)): return user

    @app.get('/teacher')
    def as_teacher(user: dict = teacher.Depends(teacher.get_current_teacher)): return user

    client = TestClient(app)
    return lambda path, sent: client.get(path, headers={'Authorization': f'Bearer {sent}'.encode()})


def test_real_sign_ins_work(supabase, site):
    assert site('/teacher', REAL_TEACHER).json() == {'id': TEACHER_ID, 'role': 'teacher'}
    assert site('/student', REAL_STUDENT).json() == {'id': STUDENT_ID, 'role': 'student', 'email': 's@example.com'}
    assert site('/teacher', REAL_STUDENT).status_code == 403


def test_the_site_administrator_can_teach_too(supabase, site):
    supabase['users'][REAL_TEACHER]['app_metadata'] = {'role': 'admin'}
    assert site('/teacher', REAL_TEACHER).json() == {'id': TEACHER_ID, 'role': 'teacher'}


@pytest.mark.parametrize('sent', FORGED)
def test_made_up_sign_ins_are_refused(supabase, site, sent):
    assert site('/student', sent).status_code == 401
    assert site('/teacher', sent).status_code == 401
    assert asyncio.run(main.get_user_id(f'Bearer {sent}')) is None


def test_the_older_routes_use_the_checked_id(supabase):
    assert asyncio.run(main.get_user_id(f'Bearer {REAL_STUDENT}')) == STUDENT_ID
    assert asyncio.run(main.get_user_id(None)) is None


@pytest.mark.parametrize('problem', ['network', 500, 429])
def test_trouble_at_supabase_does_not_look_like_being_signed_out(supabase, site, problem):
    supabase['down'] = problem
    assert site('/student', REAL_STUDENT).status_code == 503
    supabase['down'] = None
    assert site('/student', REAL_STUDENT).status_code == 200


def test_a_sign_in_is_remembered_for_a_minute(supabase, site, monkeypatch):
    now = [1000.0]
    monkeypatch.setattr(jwt_verify.time, 'time', lambda: now[0])
    for _ in range(3):
        site('/student', REAL_STUDENT)
    assert len(supabase['asked']) == 1
    now[0] += 61
    supabase['down'] = 403
    assert site('/student', REAL_STUDENT).status_code == 401


def test_a_changed_role_counts_straight_away(supabase, site):
    site('/student', REAL_STUDENT), site('/teacher', REAL_TEACHER)
    jwt_verify.forget_user(STUDENT_ID)
    site('/student', REAL_STUDENT), site('/teacher', REAL_TEACHER)
    assert supabase['asked'] == [REAL_STUDENT, REAL_TEACHER, REAL_STUDENT]
