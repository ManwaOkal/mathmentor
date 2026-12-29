"""Tests for what teachers see about their students' work. Uses a fake database."""
import copy
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from api.routers import student, teacher  # noqa: E402
from tutoring import progress  # noqa: E402

NOW = datetime.now(timezone.utc)
CHAT = [{'role': 'assistant', 'content': 'Hi'}, {'role': 'user', 'content': 'PRIVATE words'}, {'role': 'assistant', 'content': 'Good'}]


def ago(**time):
    return (NOW - timedelta(**time)).isoformat()


def same(shown, saved):
    return progress.moment(shown) == progress.moment(saved)


def pick(row, columns):
    """The columns asked for, including `name:metadata->key`."""
    if columns == '*':
        return row
    found = {}
    for column in columns.replace(' ', '').split(','):
        name, _, path = column.rpartition(':')
        if '->' in path:
            field, key = path.replace('->>', '->').split('->')
            found[name] = (row.get(field) or {}).get(key)
        else:
            found[path] = row.get(path)
    return found


class Query:
    def __init__(self, world, table):
        self.world, self.table = world, table
        self.tests, self.columns, self.change, self.one, self.part, self.sort = [], '*', None, False, (0, 999), None

    def select(self, columns='*'): self.columns = columns; return self
    def eq(self, key, value): self.tests.append(lambda row: row.get(key) == value); return self
    def in_(self, key, values): assert len(values) <= 100; self.tests.append(lambda row: row.get(key) in values); return self
    def order(self, key): self.sort = key; return self
    def range(self, first, last): self.part = (first, last); return self
    def limit(self, count): self.part = (0, count - 1); return self
    def single(self): self.one = True; return self
    def update(self, change): self.change = change; return self

    def execute(self):
        rows = [row for row in self.world['database'].get(self.table, []) if all(test(row) for test in self.tests)]
        if self.change is not None:
            for row in rows:
                row.update(copy.deepcopy(self.change))
        if self.sort:
            rows.sort(key=lambda row: row[self.sort])
        first, last = self.part
        rows = [copy.deepcopy(pick(row, self.columns)) for row in rows[first:min(last + 1, first + 1000)]]
        self.world['read'].append((self.table, rows))
        return type('Result', (), {'data': (rows[0] if rows else None) if self.one else rows})()


def work(student_id, activity_id, status='assigned', **more):
    return {'student_activity_id': f'{student_id}-{activity_id}', 'student_id': student_id, 'activity_id': activity_id, 'status': status, 'metadata': {}, **more}


@pytest.fixture
def world(monkeypatch):
    lesson = {'teacher_id': 't1', 'classroom_id': None, 'document_id': None, 'metadata': {}, 'settings': {}, 'activity_type': 'conversational', 'difficulty': 'advanced'}
    database = {
        'classrooms': [{'classroom_id': 'c1', 'teacher_id': 't1'}, {'classroom_id': 'c2', 'teacher_id': 't1'}, {'classroom_id': 'c3', 'teacher_id': 't2'}],
        'teacher_documents': [{'document_id': 'd1', 'classroom_id': 'c1', 'teacher_id': 't1'}],
        'student_enrollments': [{'classroom_id': 'c1', 'student_id': who, 'enrolled_at': ago(days=30)} for who in ('ana', 'ben', 'cy')],
        'users': [{'id': 'ana', 'name': 'Ana', 'email': 'ana@x.org'}, {'id': 'ben', 'name': 'Ben', 'email': 'ben@x.org'}, {'id': 'cy', 'name': None, 'email': 'cy@x.org'}],
        'learning_activities': [
            {**lesson, 'activity_id': 'limits', 'title': 'Limits', 'classroom_id': 'c1', 'created_at': ago(days=9)},
            {**lesson, 'activity_id': 'slopes', 'title': 'Slopes', 'document_id': 'd1', 'created_at': ago(days=8)},
            {**lesson, 'activity_id': 'older', 'title': 'Older', 'settings': {'classroom_id': 'c1'}, 'created_at': ago(days=10)},
            {**lesson, 'activity_id': 'other class', 'title': 'Other', 'classroom_id': 'c2', 'settings': {'classroom_id': 'c1'}, 'created_at': ago(days=7)},
            {**lesson, 'activity_id': 'other teacher', 'title': 'Theirs', 'classroom_id': 'c1', 'teacher_id': 't2', 'created_at': ago(days=7)},
        ],
        'student_activities': [
            work('ana', 'limits', 'completed', score='90.00', started_at=ago(days=20), completed_at=ago(days=19), feedback='Lovely',
                 metadata={'active_seconds': 600, 'messages_sent': 7, 'last_updated': ago(days=19), 'conversation_history': CHAT}),
            work('ana', 'slopes', 'in_progress', started_at=ago(hours=2),
                 metadata={'active_seconds': 300, 'messages_sent': 2, 'last_updated': ago(hours=1), 'conversation_history': CHAT}),
            work('ana', 'older', 'completed', score=0, completed_at=ago(days=40)),
            work('ana', 'other class', 'completed', score=10, completed_at=ago(minutes=1)),
            work('ana', 'other teacher', 'completed', score=10, completed_at=ago(minutes=1)),
            work('ben', 'limits', 'graded', score=70, completed_at=ago(days=12), metadata={'last_updated': (NOW - timedelta(days=12)).replace(tzinfo=None).isoformat()}),
            work('ben', 'slopes'),
            work('left the class', 'limits', 'completed', score=100, completed_at=ago(minutes=1)),
        ],
    }
    state = {'database': database, 'read': [], 'user': 't1'}
    app = FastAPI()
    for router in (student, teacher):
        app.include_router(router.router)
        monkeypatch.setattr(router, 'get_supabase_client', lambda: type('DB', (), {'table': lambda _, name: Query(state, name)})())
    app.dependency_overrides[student.get_current_student] = lambda: {'id': state['user'], 'role': 'student'}
    app.dependency_overrides[teacher.get_current_teacher] = lambda: {'id': state['user'], 'role': 'teacher'}
    state['client'] = TestClient(app)
    return state


def class_page(world, status=200):
    response = world['client'].get('/api/teacher/analytics/c1')
    assert response.status_code == status, response.text
    return response.json()


def saved(world, key):
    return next(row for row in world['database']['student_activities'] if row['student_activity_id'] == key)


# ---------- The class ----------

def test_only_this_class_is_counted(world):
    page = class_page(world)
    assert page['metrics'] == {
        'total_students': 3, 'active_students': 1, 'total_activities_assigned': 5, 'started_activities': 4,
        'completed_activities': 3, 'average_score': 53.33, 'active_seconds': 900
    }
    assert {record['activity_id'] for record in page['records']} == {'limits', 'slopes', 'older'}
    assert {record['student_id'] for record in page['records']} == {'ana', 'ben'}


def test_each_student(world):
    ben, ana, cy = class_page(world)['student_performance']
    assert (ana['name'], ana['total_activities'], ana['started_activities'], ana['completed_activities']) == ('Ana', 3, 3, 2)
    assert (ana['average_score'], ana['scored_activities'], ana['active_seconds']) == (45, 2, 900)
    assert same(ana['last_activity_date'], saved(world, 'ana-slopes')['metadata']['last_updated'])
    # Time was not recorded for Ben, which is different from none
    assert (ben['name'], ben['started_activities'], ben['average_score'], ben['active_seconds']) == ('Ben', 1, 70, None)
    assert (cy['name'], cy['total_activities'], cy['scored_activities'], cy['last_activity_date']) == ('cy@x.org', 0, 0, None)


def test_each_lesson_oldest_first(world):
    older, limits, slopes = class_page(world)['lessons']
    assert (older['title'], older['scored_activities'], older['average_score']) == ('Older', 1, 0)
    assert (limits['total_activities'], limits['completed_activities'], limits['average_score'], limits['average_active_seconds']) == (2, 2, 80, 600)
    assert (slopes['total_activities'], slopes['started_activities'], slopes['completed_activities']) == (2, 1, 0)


def test_chats_are_never_read(world):
    assert 'PRIVATE' not in world['client'].get('/api/teacher/analytics/c1').text
    assert 'PRIVATE' not in world['client'].get('/api/teacher/analytics/c1/student/ana').text
    assert all('PRIVATE' not in str(rows) for _, rows in world['read'])


def test_large_classes_are_read_in_full(world):
    lessons = [{**world['database']['learning_activities'][0], 'activity_id': f'l{number}'} for number in range(130)]
    people = [f'p{number}' for number in range(120)]
    world['database'].update({
        'learning_activities': lessons,
        'student_enrollments': [{'classroom_id': 'c1', 'student_id': person} for person in people],
        'users': [{'id': person, 'name': person, 'email': ''} for person in people],
        'student_activities': [work(person, lesson['activity_id'], 'completed', score=50) for person in people for lesson in lessons],
    })
    page = class_page(world)
    assert page['metrics']['completed_activities'] == len(page['records']) == 120 * 130
    assert all(person['name'].startswith('p') and person['total_activities'] == 130 for person in page['student_performance'])


def test_an_empty_class(world):
    world['database']['student_enrollments'] = []
    page = class_page(world)
    assert page['student_performance'] == page['lessons'] == page['records'] == [] and page['metrics']['total_students'] == 0


def test_other_teachers_cannot_look(world):
    world['user'] = 't2'
    class_page(world, 404)
    assert world['client'].get('/api/teacher/analytics/c1/student/ana').status_code == 404


# ---------- One student ----------

def test_one_student(world):
    page = world['client'].get('/api/teacher/analytics/c1/student/ana').json()
    assert (page['name'], page['email'], page['enrolled_at']) == ('Ana', 'ana@x.org', world['database']['student_enrollments'][0]['enrolled_at'])
    totals = page['summary']
    assert (totals['total_activities'], totals['completed_activities'], totals['in_progress_activities'], totals['assigned_activities']) == (3, 2, 1, 0)
    assert (totals['highest_score'], totals['lowest_score'], totals['completion_rate'], totals['active_seconds']) == (90, 0, 66.67, 900)
    slopes, limits, older = page['activity_breakdown']
    assert (slopes['title'], slopes['status'], slopes['score'], slopes['messages_sent']) == ('Slopes', 'in_progress', None, 2)
    assert (limits['title'], limits['feedback'], limits['active_seconds'], limits['difficulty']) == ('Limits', 'Lovely', 600, 'advanced')
    assert (older['title'], older['score'], older['active_seconds']) == ('Older', 0, None)


def test_a_student_from_another_class(world):
    assert world['client'].get('/api/teacher/analytics/c1/student/left the class').status_code == 404


# ---------- What lessons record ----------

def test_opening_a_lesson_starts_it_once(world):
    world['user'] = 'ben'
    start = lambda: world['client'].post('/api/student/activities/slopes/start').json()
    assert start() == {'student_activity_id': 'ben-slopes'}
    assert saved(world, 'ben-slopes')['status'] == 'in_progress' and progress.moment(saved(world, 'ben-slopes')['started_at']) >= NOW
    saved(world, 'ben-slopes')['started_at'] = earlier = ago(hours=5)
    assert start() == {'student_activity_id': 'ben-slopes'} and saved(world, 'ben-slopes')['started_at'] == earlier


def test_opening_a_finished_lesson_changes_nothing(world):
    world['user'] = 'ana'
    before = copy.deepcopy(saved(world, 'ana-limits'))
    world['client'].post('/api/student/activities/limits/start')
    assert saved(world, 'ana-limits') == before


def save(world, **extra):
    world['user'] = 'ben'
    response = world['client'].post('/api/student/activities/ben-slopes/save-conversation', json={'conversation_history': CHAT, **extra})
    assert response.status_code == 200, response.text
    return saved(world, 'ben-slopes')['metadata']


def test_saving_keeps_the_time_and_messages(world):
    saved(world, 'ben-slopes')['metadata'] = {'kept': 'yes'}
    details = save(world, active_seconds=95.7)
    assert (details['active_seconds'], details['messages_sent'], details['kept'], details['conversation_history']) == (95, 1, 'yes', CHAT)
    assert progress.moment(details['last_updated']) >= NOW


@pytest.mark.parametrize('sent, kept', [(40, 95), (120, 120), (-5, 95), (1e12, progress.LONGEST_LESSON)])
def test_time_never_goes_down_or_past_the_limit(world, sent, kept):
    save(world, active_seconds=95)
    assert save(world, active_seconds=sent)['active_seconds'] == kept


def test_a_page_opened_before_the_update_can_still_save(world):
    saved(world, 'ben-slopes')['metadata'] = None
    assert 'active_seconds' not in save(world)
    assert save(world, active_seconds=9)['active_seconds'] == 9
    assert save(world)['active_seconds'] == 9


def test_finishing_a_lesson(world):
    world['user'] = 'ben'
    body = {'conversation_history': CHAT, 'score': 88, 'feedback': 'Well done', 'active_seconds': 480}
    assert world['client'].post('/api/student/activities/ben-slopes/complete-conversational', json=body).status_code == 200
    world['user'] = 't1'
    record = next(record for record in class_page(world)['records'] if (record['student_id'], record['activity_id']) == ('ben', 'slopes'))
    assert (record['status'], record['score'], record['active_seconds'], record['messages_sent']) == ('completed', 88, 480, 1)
    assert progress.moment(record['completed_at']) >= NOW


def test_students_see_lessons_in_the_order_the_teacher_made_them():
    def lesson(title, status, made):
        return {'status': status, 'learning_activities': {'title': title, 'created_at': ago(days=made)}}

    listed = student.in_lesson_order([
        lesson('Third', 'assigned', 3), lesson('First', 'completed', 5), lesson('Fourth', 'in_progress', 2),
        lesson('Second', 'assigned', 4), {'status': 'assigned', 'learning_activities': None},
    ])
    assert [(row['learning_activities'] or {}).get('title') for row in listed] == ['Fourth', None, 'Second', 'Third', 'First']
