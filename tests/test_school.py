"""Tests for schools and their teachers. Uses a fake database: the rules inside the database are in 016_schools.sql."""
import copy
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from api.routers import school, teacher  # noqa: E402

HEAD, JOY, SOLO, OTHER = (f'{n * 8}-{n * 4}-4{n * 3}-8{n * 3}-{n * 12}' for n in '1234')


def ago(**time):
    return (datetime.now(timezone.utc) - timedelta(**time)).isoformat()


class Query:
    def __init__(self, world, table):
        self.world, self.table = world, table
        self.tests, self.columns, self.part, self.do, self.one = [], '*', (0, 999), None, False

    def select(self, columns='*'): self.columns = columns; return self
    def eq(self, key, value): self.tests.append(lambda row: row.get(key) == value); return self
    def in_(self, key, values): self.tests.append(lambda row: row.get(key) in values); return self
    def is_(self, key, value): assert value == 'null'; self.tests.append(lambda row: row.get(key) is None); return self
    def order(self, key, desc=False): return self
    def range(self, first, last): self.part = (first, last); return self
    def limit(self, count): self.part = (0, count - 1); return self
    def single(self): self.one = True; return self
    def insert(self, rows): self.do = rows if isinstance(rows, list) else [rows]; return self
    def delete(self): self.do = 'delete'; return self

    def execute(self):
        rows = self.world['database'].setdefault(self.table, [])
        if isinstance(self.do, list):
            rows.extend(self.do)
            self.world['added'].append((self.table, self.do))
            found = self.do
        else:
            found = [row for row in rows if all(test(row) for test in self.tests)]
            if self.do == 'delete':
                rows[:] = [row for row in rows if row not in found]
        found = [copy.deepcopy(row if '*' in self.columns else {key: row.get(key) for key in self.columns.split(', ')}) for row in found]
        return type('Result', (), {'data': (found[0] if found else None) if self.one else found[self.part[0]:self.part[1] + 1]})()


class Rpc:
    def __init__(self, world, name, values): self.world, self.name, self.values = world, name, values

    def execute(self):
        self.world['calls'].append((self.name, self.values))
        if self.world['refuse']:
            raise APIError({'code': 'P0001', 'message': self.world['refuse'], 'hint': None, 'details': None})
        return type('Result', (), {'data': 'new-school'})()


@pytest.fixture
def world(monkeypatch):
    invite = {'school_id': 's1', 'invited_by': HEAD, 'created_at': ago(days=1), 'expires_at': ago(days=-13), 'used_at': None}
    world = {'me': HEAD, 'refuse': None, 'calls': [], 'added': [], 'forgotten': [], 'database': {
        'schools': [{'school_id': 's1', 'name': 'Chavakali High School'}, {'school_id': 's2', 'name': 'Kisii School'}],
        'school_members': [
            {'user_id': JOY, 'school_id': 's1', 'role': 'teacher', 'joined_at': ago(days=2)},
            {'user_id': HEAD, 'school_id': 's1', 'role': 'admin', 'joined_at': ago(days=9)},
            {'user_id': OTHER, 'school_id': 's2', 'role': 'admin', 'joined_at': ago(days=9)},
        ],
        'users': [{'id': HEAD, 'name': 'Zawadi Head', 'email': 'z@x.y'}, {'id': JOY, 'name': 'Joy', 'email': 'j@x.y'}, {'id': OTHER, 'name': 'Other', 'email': 'o@x.y'}],
        'classrooms': [{'classroom_id': 'c1', 'teacher_id': JOY}, {'classroom_id': 'c2', 'teacher_id': JOY}, {'classroom_id': 'c3', 'teacher_id': OTHER}],
        'student_enrollments': [
            {'enrollment_id': 'e1', 'classroom_id': 'c1', 'student_id': 'amy'}, {'enrollment_id': 'e2', 'classroom_id': 'c2', 'student_id': 'amy'},
            {'enrollment_id': 'e3', 'classroom_id': 'c2', 'student_id': 'ben'}, {'enrollment_id': 'e4', 'classroom_id': 'c3', 'student_id': 'cat'},
        ],
        'school_invites': [
            {**invite, 'invite_id': 'a' * 8 + '-aaaa-4aaa-8aaa-' + 'a' * 12, 'name': 'Open', 'code': 'OPEN'},
            {**invite, 'invite_id': 'i2', 'name': 'Used', 'code': 'USED', 'used_at': ago(hours=1)},
            {**invite, 'invite_id': 'i3', 'name': 'Old', 'code': 'OLD', 'expires_at': ago(hours=1)},
            {**invite, 'invite_id': 'b' * 8 + '-bbbb-4bbb-8bbb-' + 'b' * 12, 'name': 'Theirs', 'code': 'THEIRS', 'school_id': 's2'},
        ],
        'learning_activities': [{'activity_id': 'a1', 'teacher_id': JOY, 'classroom_id': 'c1'}],
    }}
    database = type('Client', (), {'table': lambda _, name: Query(world, name), 'rpc': lambda _, name, values: Rpc(world, name, values)})
    for module in (school, teacher):
        monkeypatch.setattr(module, 'get_supabase_client', database)
    monkeypatch.setattr(school, 'verify_supabase_token', lambda token: {'id': world['me']} if token == 'good' else None)
    monkeypatch.setattr(school, 'forget_user', world['forgotten'].append)
    app = FastAPI()
    app.include_router(school.router)
    app.include_router(teacher.router)
    app.dependency_overrides[teacher.get_current_teacher] = lambda: {'id': world['me'], 'role': 'teacher'}
    world['send'] = TestClient(app, headers={'Authorization': 'Bearer good'}).request
    return world


def test_everything_except_reading_an_invite_needs_a_sign_in(world):
    for method, path in [('GET', ''), ('POST', ''), ('POST', '/invites'), ('DELETE', f'/invites/{JOY}'), ('POST', '/join'), ('PATCH', f'/members/{JOY}'), ('DELETE', f'/members/{JOY}')]:
        body = {'name': 'Name', 'code': 'x', 'role': 'admin'} if method in ('POST', 'PATCH') else None
        for sent in ('Bearer bad', ''):
            assert world['send'](method, '/api/school' + path, json=body, headers={'Authorization': sent}).status_code == 401
    assert not world['added'] and not world['calls'] and len(world['database']['school_invites']) == 4


def test_an_administrator_sees_their_own_school(world):
    seen = world['send']('GET', '/api/school').json()
    assert seen['school'] == {'school_id': 's1', 'name': 'Chavakali High School'} and seen['role'] == 'admin' and seen['user_id'] == HEAD
    assert [(person['name'], person['role'], person['classes'], person['students']) for person in seen['people']] == [('Zawadi Head', 'admin', 0, 0), ('Joy', 'teacher', 2, 2)]
    assert [invite['code'] for invite in seen['invites']] == ['OPEN']


def test_a_teacher_sees_only_who_runs_the_school(world):
    world['me'] = JOY
    assert world['send']('GET', '/api/school').json() == {
        'school': {'school_id': 's1', 'name': 'Chavakali High School'}, 'role': 'teacher', 'admins': [{'name': 'Zawadi Head', 'email': 'z@x.y'}]}


def test_someone_without_a_school(world):
    world['me'] = SOLO
    assert world['send']('GET', '/api/school').json() == {'school': None, 'is_student': False}
    world['me'] = 'amy'
    assert world['send']('GET', '/api/school').json() == {'school': None, 'is_student': True}


def test_setting_up_a_school(world):
    world['me'] = SOLO
    assert world['send']('POST', '/api/school', json={'name': '  St  Mary\n School '}).json() == {'school_id': 'new-school'}
    assert world['calls'] == [('create_school', {'p_user_id': SOLO, 'p_name': 'St Mary School'})] and world['forgotten'] == [SOLO]
    for name in ('', '  a ', 'x' * 151):
        assert world['send']('POST', '/api/school', json={'name': name}).status_code == 422


def test_refusals_from_the_database_become_words(world):
    for reason, (status, words) in school.PROBLEMS.items():
        world['refuse'] = reason
        answer = world['send']('POST', '/api/school/join', json={'code': 'OPEN'})
        assert (answer.status_code, answer.json()['detail']) == (status, words)
    assert not world['forgotten']


def test_inviting_a_teacher(world):
    links = [world['send']('POST', '/api/school/invites', json={'name': 'Amina  Yusuf'}).json() for _ in range(2)]
    assert links[0]['name'] == 'Amina Yusuf' and links[0]['school_id'] == 's1'
    assert links[0]['code'] != links[1]['code'] and len(links[0]['code']) >= 24
    for person in (JOY, SOLO):
        world['me'] = person
        assert world['send']('POST', '/api/school/invites', json={'name': 'Friend'}).status_code == 403


def test_only_open_invites_from_your_own_school_can_be_cancelled(world):
    ours, theirs = 'a' * 8 + '-aaaa-4aaa-8aaa-' + 'a' * 12, 'b' * 8 + '-bbbb-4bbb-8bbb-' + 'b' * 12
    assert world['send']('DELETE', f'/api/school/invites/{theirs}').status_code == 200
    assert world['send']('DELETE', f'/api/school/invites/{ours}').status_code == 200
    assert [invite['name'] for invite in world['database']['school_invites']] == ['Used', 'Old', 'Theirs']


def test_reading_an_invite(world):
    read = lambda code: world['send']('GET', f'/api/school/invites/{code}', headers={'Authorization': ''})
    assert read('OPEN').json() == {'school_name': 'Chavakali High School', 'name': 'Open'}
    assert [read(code).status_code for code in ('USED', 'OLD', 'NOPE')] == [410, 410, 404]


def test_changing_and_removing_people(world):
    world['send']('PATCH', f'/api/school/members/{JOY}', json={'role': 'admin'})
    world['send']('DELETE', f'/api/school/members/{JOY}')
    assert world['calls'] == [('change_school_member', {'p_admin_id': HEAD, 'p_member_id': JOY, 'p_role': role}) for role in ('admin', None)]
    assert world['forgotten'] == [JOY]
    assert world['send']('PATCH', f'/api/school/members/{JOY}', json={'role': None}).status_code == 422
    assert world['send']('PATCH', f'/api/school/members/{JOY}', json={'role': 'owner'}).status_code == 422


def test_teachers_can_only_add_to_their_own_classes_and_students(world):
    world['me'] = JOY
    lesson = {'title': 'T', 'topic': 'Limits', 'description': 'D', 'difficulty': 'beginner', 'teaching_style': 'guided', 'estimated_time_minutes': 10}
    assert world['send']('POST', '/api/teacher/activities/conversational', json={**lesson, 'classroom_id': 'c3'}).status_code == 404
    upload = world['send']('POST', '/api/teacher/documents/upload', files={'file': ('a.txt', b'x')}, data={'metadata': json.dumps({'classroom_id': 'c3'})})
    assert upload.status_code == 404 and not world['added']
    answer = world['send']('POST', '/api/teacher/activities/assign', json={'activity_id': 'a1', 'student_ids': ['amy', 'cat', 'amy', 'ben']})
    assert answer.json()['assigned_count'] == 2
    assert [row['student_id'] for row in world['added'][0][1]] == ['amy', 'ben']
