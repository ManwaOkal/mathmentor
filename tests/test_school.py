"""Tests for schools and their teachers. Uses a fake database: the rules inside the database are in migrations 016 to 020."""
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

from api.routers import admin, school, student, teacher  # noqa: E402

HEAD, JOY, SOLO, OTHER, OWNER, S1, S2, S3, NEW_SCHOOL = (f'{n * 8}-{n * 4}-4{n * 3}-8{n * 3}-{n * 12}' for n in '12345abcd')
C1, C2, C3, C4 = (f'{n * 8}-{n * 4}-4{n * 3}-8{n * 3}-{n * 12}' for n in '6789')
FAY = 'f' * 8 + '-ffff-4fff-8fff-' + 'f' * 12
RUN_IT = 'e' * 8 + '-eeee-4eee-8eee-' + 'e' * 12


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

    def upsert(self, row, on_conflict, ignore_duplicates):
        assert ignore_duplicates
        same = lambda old: all(old[key] == row[key] for key in on_conflict.split(','))
        return self if any(map(same, self.world['database'].setdefault(self.table, []))) else self.insert(row)

    def execute(self):
        if self.do and self.table == self.world['clash'].get('table'):
            raise APIError({'code': self.world['clash']['code'], 'message': 'no', 'hint': None, 'details': None})
        rows = self.world['database'].setdefault(self.table, [])
        if isinstance(self.do, list):
            for row in self.do if self.table == 'schools' else []:
                row.update(school_id=NEW_SCHOOL, created_at=ago())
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
    invite = {'school_id': S1, 'role': 'teacher', 'invited_by': HEAD, 'created_at': ago(days=1), 'expires_at': ago(days=-13), 'used_at': None}
    world = {'me': HEAD, 'refuse': None, 'clash': {}, 'calls': [], 'added': [], 'forgotten': [], 'database': {
        'schools': [{'school_id': S1, 'name': 'Chavakali High School', 'join_code': 'OURS01', 'created_at': ago(days=9)}, {'school_id': S2, 'name': 'Kisii School', 'join_code': 'THEM02', 'created_at': ago(days=8)},
                    {'school_id': S3, 'name': 'Nobody Yet', 'created_at': ago(days=1)}],
        'school_members': [
            {'user_id': JOY, 'school_id': S1, 'role': 'teacher', 'joined_at': ago(days=2)},
            {'user_id': HEAD, 'school_id': S1, 'role': 'admin', 'joined_at': ago(days=9)},
            {'user_id': OTHER, 'school_id': S2, 'role': 'admin', 'joined_at': ago(days=9)},
        ],
        'users': [{'id': HEAD, 'name': 'Zawadi Head', 'email': 'z@x.y'}, {'id': JOY, 'name': 'Joy', 'email': 'j@x.y'}, {'id': OTHER, 'name': 'Other', 'email': 'o@x.y'}],
        'classrooms': [
            {'classroom_id': C4, 'teacher_id': SOLO, 'name': 'No School', 'join_code': 'SOLO44'}, {'classroom_id': C1, 'teacher_id': JOY, 'name': 'Limits', 'join_code': 'JOY111'},
            {'classroom_id': C2, 'teacher_id': JOY, 'name': 'algebra', 'join_code': 'JOY222'}, {'classroom_id': C3, 'teacher_id': OTHER, 'name': 'Theirs', 'join_code': 'OTH333'},
        ],
        'student_enrollments': [
            {'enrollment_id': 'e1', 'classroom_id': C1, 'student_id': 'amy'}, {'enrollment_id': 'e2', 'classroom_id': C2, 'student_id': 'amy'},
            {'enrollment_id': 'e3', 'classroom_id': C2, 'student_id': 'ben'}, {'enrollment_id': 'e4', 'classroom_id': C3, 'student_id': 'cat'},
        ],
        'school_students': [{'school_id': S1, 'student_id': 'dan'}, {'school_id': S1, 'student_id': 'amy'}, {'school_id': S2, 'student_id': 'eve'}],
        'school_invites': [
            {**invite, 'invite_id': 'a' * 8 + '-aaaa-4aaa-8aaa-' + 'a' * 12, 'name': 'Open', 'code': 'OPEN'},
            {**invite, 'invite_id': 'i2', 'name': 'Used', 'code': 'USED', 'used_at': ago(hours=1)},
            {**invite, 'invite_id': 'i3', 'name': 'Old', 'code': 'OLD', 'expires_at': ago(hours=1)},
            {**invite, 'invite_id': 'b' * 8 + '-bbbb-4bbb-8bbb-' + 'b' * 12, 'name': 'Theirs', 'code': 'THEIRS', 'school_id': S2},
            {**invite, 'invite_id': RUN_IT, 'name': 'New Head', 'code': 'RUN', 'school_id': S3, 'role': 'admin'},
            {**invite, 'invite_id': 'i6', 'name': 'Late Head', 'code': 'LATE', 'school_id': S3, 'role': 'admin', 'expires_at': ago(hours=1)},
        ],
        'learning_activities': [{'activity_id': 'a1', 'teacher_id': JOY, 'classroom_id': C1}],
        'student_activities': [],
    }}
    database = type('Client', (), {'table': lambda _, name: Query(world, name), 'rpc': lambda _, name, values: Rpc(world, name, values)})
    for module in (admin, school, student, teacher):
        monkeypatch.setattr(module, 'get_supabase_client', database)
    monkeypatch.setattr(school, 'verify_supabase_token', lambda token: {'id': world['me'], 'role': 'admin' if world['me'] == OWNER else 'teacher'} if token == 'good' else None)
    monkeypatch.setattr(school, 'forget_user', world['forgotten'].append)
    app = FastAPI()
    app.include_router(school.router)
    app.include_router(teacher.router)
    app.include_router(student.router)
    app.include_router(admin.router)
    app.dependency_overrides[teacher.get_current_teacher] = lambda: {'id': world['me'], 'role': 'teacher'}
    app.dependency_overrides[student.get_current_student] = lambda: {'id': world['me'], 'role': 'student'}
    world['send'] = TestClient(app, headers={'Authorization': 'Bearer good'}).request
    return world


def test_everything_except_reading_an_invite_needs_a_sign_in(world):
    for method, path in [('GET', ''), ('POST', '/invites'), ('DELETE', f'/invites/{JOY}'), ('POST', '/join'), ('PATCH', f'/members/{JOY}'), ('DELETE', f'/members/{JOY}')]:
        body = {'name': 'Name', 'code': 'x', 'role': 'admin'} if method in ('POST', 'PATCH') else None
        for sent in ('Bearer bad', ''):
            assert world['send'](method, '/api/school' + path, json=body, headers={'Authorization': sent}).status_code == 401
    assert not world['added'] and not world['calls'] and len(world['database']['school_invites']) == 6


def test_an_administrator_sees_their_own_school(world):
    seen = world['send']('GET', '/api/school').json()
    assert seen['school'] == {'school_id': S1, 'name': 'Chavakali High School', 'join_code': 'OURS01'} and seen['role'] == 'admin' and seen['user_id'] == HEAD
    assert [(person['name'], person['role'], person['classes']) for person in seen['people']] == [
        ('Zawadi Head', 'admin', []),
        ('Joy', 'teacher', [{'classroom_id': C2, 'name': 'algebra', 'students': 2}, {'classroom_id': C1, 'name': 'Limits', 'students': 1}])]
    assert [invite['code'] for invite in seen['invites']] == ['OPEN']


def test_a_teacher_sees_only_who_runs_the_school(world):
    world['me'] = JOY
    assert world['send']('GET', '/api/school').json() == {
        'school': {'school_id': S1, 'name': 'Chavakali High School'}, 'role': 'teacher', 'admins': [{'name': 'Zawadi Head', 'email': 'z@x.y'}]}


def test_someone_without_a_school(world):
    world['me'] = SOLO
    assert world['send']('GET', '/api/school').json() == {'school': None, 'is_student': False}
    world['me'] = 'amy'
    assert world['send']('GET', '/api/school').json() == {'school': None, 'is_student': True}


def test_people_can_no_longer_set_up_a_school(world):
    world['me'] = SOLO
    assert world['send']('POST', '/api/school', json={'name': 'Mine'}).status_code == 405


def test_refusals_from_the_database_become_words(world):
    for reason, (status, words) in school.PROBLEMS.items():
        world['refuse'] = reason
        answer = world['send']('POST', '/api/school/join', json={'code': 'OPEN'})
        assert (answer.status_code, answer.json()['detail']) == (status, words)
    assert not world['forgotten']


def test_inviting_a_teacher(world):
    links = [world['send']('POST', '/api/school/invites', json={'name': 'Amina  Yusuf'}).json() for _ in range(2)]
    assert links[0]['name'] == 'Amina Yusuf' and links[0]['school_id'] == S1 and links[0]['role'] == 'teacher'
    assert links[0]['code'] != links[1]['code'] and len(links[0]['code']) >= 24
    assert world['send']('POST', '/api/school/invites', json={'name': 'Friend', 'role': 'admin'}).json()['role'] == 'teacher'
    for person in (JOY, SOLO):
        world['me'] = person
        assert world['send']('POST', '/api/school/invites', json={'name': 'Friend'}).status_code == 403


def test_only_open_invites_from_your_own_school_can_be_cancelled(world):
    ours, theirs = 'a' * 8 + '-aaaa-4aaa-8aaa-' + 'a' * 12, 'b' * 8 + '-bbbb-4bbb-8bbb-' + 'b' * 12
    assert world['send']('DELETE', f'/api/school/invites/{theirs}').status_code == 200
    assert world['send']('DELETE', f'/api/school/invites/{ours}').status_code == 200
    assert [invite['name'] for invite in world['database']['school_invites']] == ['Used', 'Old', 'Theirs', 'New Head', 'Late Head']


def test_reading_an_invite(world):
    read = lambda code: world['send']('GET', f'/api/school/invites/{code}', headers={'Authorization': ''})
    assert read('OPEN').json() == {'school_id': S1, 'school_name': 'Chavakali High School', 'name': 'Open', 'role': 'teacher'}
    assert read('RUN').json() == {'school_id': S3, 'school_name': 'Nobody Yet', 'name': 'New Head', 'role': 'admin'}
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
    assert world['send']('POST', '/api/teacher/activities/conversational', json={**lesson, 'classroom_id': C3}).status_code == 404
    upload = world['send']('POST', '/api/teacher/documents/upload', files={'file': ('a.txt', b'x')}, data={'metadata': json.dumps({'classroom_id': C3})})
    assert upload.status_code == 404 and not world['added']
    answer = world['send']('POST', '/api/teacher/activities/assign', json={'activity_id': 'a1', 'student_ids': ['amy', 'cat', 'amy', 'ben']})
    assert answer.json()['assigned_count'] == 2
    assert [row['student_id'] for row in world['added'][0][1]] == ['amy', 'ben']


def test_nothing_is_deleted_until_the_teacher_confirms(world):
    world['me'] = JOY
    lessons, work = world['database']['learning_activities'], world['database']['student_activities']
    work += [{'student_activity_id': 'w1', 'activity_id': 'a1', 'status': 'completed'}, {'student_activity_id': 'w2', 'activity_id': 'a1', 'status': 'assigned'}, {'student_activity_id': 'w3', 'activity_id': 'a2', 'status': 'assigned'}]
    lessons.append({'activity_id': 'a2', 'teacher_id': OTHER, 'classroom_id': C3})
    # Looking, or an old page's trial delete, leaves everything alone
    assert world['send']('GET', '/api/teacher/activities/a1/assignments').json() == {'assigned': 2, 'started': 1}
    early = world['send']('DELETE', '/api/teacher/activities/a1?force=false')
    assert early.status_code == 409 and 'student' in early.json()['detail']
    assert len(lessons) == 2 and len(work) == 3
    # Confirming deletes this activity and the work on it, and nothing else
    assert world['send']('DELETE', '/api/teacher/activities/a1?force=true').status_code == 200
    assert [row['activity_id'] for row in world['database']['learning_activities']] == ['a2']
    assert [row['student_activity_id'] for row in world['database']['student_activities']] == ['w3']


def test_an_activity_that_is_gone_or_someone_elses(world):
    world['me'] = JOY
    world['database']['learning_activities'].append({'activity_id': 'a2', 'teacher_id': OTHER, 'classroom_id': C3})
    for method, path in [('DELETE', '/a9?force=true'), ('DELETE', '/a2?force=true'), ('GET', '/a9/assignments'), ('GET', '/a2/assignments')]:
        answer = world['send'](method, f'/api/teacher/activities{path}')
        assert (answer.status_code, answer.json()['detail']) == (404, 'This activity no longer exists.')
    assert len(world['database']['learning_activities']) == 2


ADMIN_ROUTES = [('GET', '/schools'), ('POST', '/schools'), ('DELETE', f'/schools/{S3}'), ('POST', f'/schools/{S1}/invites'), ('DELETE', f'/invites/{RUN_IT}')]


def test_only_the_site_administrator_can_use_the_admin_tools(world):
    before = copy.deepcopy(world['database'])
    for person, sent, expected in [(HEAD, 'Bearer good', 403), (JOY, 'Bearer good', 403), (OWNER, 'Bearer bad', 401), (OWNER, '', 401)]:
        world['me'] = person
        for method, path in ADMIN_ROUTES:
            body = {'name': 'Name', 'admin_name': 'Me'} if method == 'POST' else None
            assert world['send'](method, '/api/admin' + path, json=body, headers={'Authorization': sent}).status_code == expected
    assert world['database'] == before and not world['calls']


def test_the_site_administrator_sees_every_school(world):
    world['me'] = OWNER
    seen = world['send']('GET', '/api/admin/schools').json()
    assert [(item['name'], item['people'], [person['name'] for person in item['admins']], [invite['code'] for invite in item['invites']]) for item in seen] == [
        ('Nobody Yet', 0, [], ['RUN']), ('Kisii School', 1, ['Other'], []), ('Chavakali High School', 2, ['Zawadi Head'], [])]


def test_creating_a_school(world):
    world['me'] = OWNER
    made = world['send']('POST', '/api/admin/schools', json={'name': '  St  Mary\n School ', 'admin_name': ' Amina  Yusuf '}).json()
    assert made['school_id'] == NEW_SCHOOL and made['invite']['role'] == 'admin' and made['invite']['name'] == 'Amina Yusuf' and len(made['invite']['code']) >= 24
    assert [(table, rows[0].get('name')) for table, rows in world['added']] == [('schools', 'St Mary School'), ('school_invites', 'Amina Yusuf')]
    # Creating a school doesn't make the site administrator one of its people
    assert not any(member['school_id'] == NEW_SCHOOL for member in world['database']['school_members'])
    for body in ({'name': 'a', 'admin_name': 'A'}, {'name': 'x' * 151, 'admin_name': 'A'}, {'name': 'Fine', 'admin_name': '  '}, {'name': 'Fine'}):
        assert world['send']('POST', '/api/admin/schools', json=body).status_code == 422


def test_only_a_school_nobody_has_joined_can_be_deleted(world):
    world['me'] = OWNER
    assert world['send']('DELETE', f'/api/admin/schools/{S1}').status_code == 409
    assert world['send']('DELETE', f'/api/admin/schools/{S3}').status_code == 200
    assert [item['name'] for item in world['database']['schools']] == ['Chavakali High School', 'Kisii School']


def test_administrator_links(world):
    world['me'] = OWNER
    made = world['send']('POST', f'/api/admin/schools/{S1}/invites', json={'name': 'Second Head'}).json()
    assert made['role'] == 'admin' and made['school_id'] == S1
    assert world['send']('POST', f'/api/admin/schools/{JOY}/invites', json={'name': 'Nobody'}).status_code == 404
    for link in (RUN_IT, 'a' * 8 + '-aaaa-4aaa-8aaa-' + 'a' * 12):
        assert world['send']('DELETE', f'/api/admin/invites/{link}').status_code == 200
    # Teachers' links belong to their school, so that one is left alone
    assert [invite['name'] for invite in world['database']['school_invites']] == ['Open', 'Used', 'Old', 'Theirs', 'Late Head', 'Second Head']


def test_students_are_counted_once_and_staff_never(world):
    count = lambda: world['send']('GET', '/api/school').json()['students']
    # Amy and Ben are in Joy's classes, Amy also used the school's code, and Dan has only done that
    assert count() == 3
    world['database']['school_students'] += [{'school_id': S1, 'student_id': JOY}]
    world['database']['student_enrollments'] += [{'enrollment_id': 'e5', 'classroom_id': C1, 'student_id': HEAD}]
    assert count() == 3
    # Once Joy leaves, only the two who used the school's code still count
    world['database']['school_students'].pop()
    world['database']['school_members'] = [member for member in world['database']['school_members'] if member['user_id'] != JOY]
    assert count() == 2


def test_grades_are_gone(world):
    for method, path in [('POST', '/grades'), ('DELETE', f'/grades/{C1}'), ('POST', '/classes'), ('PUT', f'/classes/{C1}/teacher'), ('DELETE', f'/classes/{C1}')]:
        assert world['send'](method, '/api/school' + path, json={}).status_code == 404
    assert 'grades' not in world['send']('GET', '/api/school').json()


def join(world, code):
    return world['send']('POST', '/api/student/classrooms/join', json={'join_code': code})


def test_a_student_joins_their_school_then_picks_a_class(world):
    world['me'] = FAY
    assert world['send']('GET', '/api/student/schools').json() == []
    for _ in range(2):
        assert join(world, ' ours01 ').json() == {'school_id': S1, 'school_name': 'Chavakali High School'}
    assert [row for row in world['database']['school_students'] if row['student_id'] == FAY] == [{'school_id': S1, 'student_id': FAY}]
    offered = [{'classroom_id': C2, 'name': 'algebra', 'teacher': 'Joy', 'joined': False}, {'classroom_id': C1, 'name': 'Limits', 'teacher': 'Joy', 'joined': False}]
    assert world['send']('GET', '/api/student/schools').json() == [{'school_id': S1, 'name': 'Chavakali High School', 'classes': offered}]
    for _ in range(2):
        assert world['send']('POST', f'/api/student/classrooms/{C1}/join').json() == {'classroom_id': C1, 'classroom_name': 'Limits'}
    assert [row['classroom_id'] for row in world['database']['student_enrollments'] if row['student_id'] == FAY] == [C1]
    # The lessons the class already has come with it
    assert [row['activity_id'] for row in world['database']['student_activities']] == ['a1']
    assert [row['joined'] for row in world['send']('GET', '/api/student/schools').json()[0]['classes']] == [False, True]


def test_a_class_code_still_works_and_a_wrong_one_is_explained(world):
    world['me'] = FAY
    assert join(world, 'joy111').json() == {'classroom_id': C1, 'classroom_name': 'Limits'}
    assert world['send']('GET', '/api/student/schools').json() == []
    wrong = join(world, 'NOPE99')
    assert wrong.status_code == 404 and wrong.json()['detail'] == "We couldn't find that code. Please check it and try again."


def test_classes_can_only_be_picked_at_your_own_school(world):
    for person, classroom in [('dan', C3), ('dan', C4), (FAY, C1), ('eve', C1), ('dan', S1)]:
        world['me'] = person
        assert world['send']('POST', f'/api/student/classrooms/{classroom}/join').status_code == 404
    assert world['send']('POST', '/api/student/classrooms/nope/join').status_code == 422
    assert not world['added']


def test_two_schools_keep_their_classes_apart(world):
    world['me'] = FAY
    for code in ('THEM02', 'OURS01'):
        assert join(world, code).status_code == 200
    seen = world['send']('GET', '/api/student/schools').json()
    assert [(item['name'], [row['name'] for row in item['classes']]) for item in seen] == [('Chavakali High School', ['algebra', 'Limits']), ('Kisii School', ['Theirs'])]
