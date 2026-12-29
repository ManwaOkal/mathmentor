"""
What teachers see about their students' work: lessons started and finished, time spent and scores.
Chats are never read here, only the small facts saved next to them.
"""
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

FINISHED = ('completed', 'graded')
ROWS_AT_ONCE = 1000  # Supabase never returns more than this in one answer
IDS_AT_ONCE = 100  # Keeps web addresses to the database a safe length
LONGEST_LESSON = 7 * 24 * 60 * 60
ROW_COLUMNS = (
    'student_activity_id, activity_id, student_id, status, score, started_at, completed_at, total_questions, correct_answers, '
    'active_seconds:metadata->active_seconds, messages_sent:metadata->messages_sent, last_saved:metadata->>last_updated'
)


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def saved_progress(metadata: Optional[dict], history: List[dict], active_seconds: Optional[float]) -> dict:
    """A lesson's saved details, brought up to date with the latest chat and time spent."""
    metadata = metadata if isinstance(metadata, dict) else {}
    updated = {
        **metadata,
        'conversation_history': history,
        'messages_sent': sum(message.get('role') == 'user' for message in history),
        'last_updated': now()
    }
    if active_seconds is not None:
        # The page sends its running total, so a save that is lost, late or repeated does no harm
        updated['active_seconds'] = max(whole(metadata.get('active_seconds')) or 0, min(max(int(active_seconds), 0), LONGEST_LESSON))
    return updated


def whole(value: Any) -> Optional[int]:
    return int(value) if isinstance(value, (int, float)) and not isinstance(value, bool) else None


def moment(value: Any) -> Optional[datetime]:
    """A saved time. Older ones were saved without a time zone, and are UTC."""
    try:
        found = datetime.fromisoformat(value.replace('Z', '+00:00'))
    except (AttributeError, ValueError):
        return None
    return found if found.tzinfo else found.replace(tzinfo=timezone.utc)


def every_row(query, key: str) -> List[dict]:
    """All the rows a query matches. `query` makes it afresh for each page."""
    rows: List[dict] = []
    while True:
        page = query().order(key).range(len(rows), len(rows) + ROWS_AT_ONCE - 1).execute().data or []
        rows.extend(page)
        if len(page) < ROWS_AT_ONCE:
            return rows


def groups(ids: List[str]):
    return (ids[start:start + IDS_AT_ONCE] for start in range(0, len(ids), IDS_AT_ONCE))


def class_lessons(supabase, classroom_id: str, teacher_id: str) -> List[dict]:
    """This teacher's lessons in one class, linked to it directly or through a document."""
    documents = supabase.table('teacher_documents').select('document_id').eq('classroom_id', classroom_id).eq('teacher_id', teacher_id).execute().data or []
    document_ids = {document['document_id'] for document in documents}

    def belongs(lesson: dict) -> bool:
        if lesson.get('classroom_id') == classroom_id or lesson.get('document_id') in document_ids:
            return True
        # Lessons saved before the classroom column existed keep it in their details
        return not lesson.get('classroom_id') and any(
            isinstance(details, dict) and details.get('classroom_id') == classroom_id
            for details in (lesson.get('metadata'), lesson.get('settings'))
        )

    lessons = every_row(lambda: supabase.table('learning_activities').select('*').eq('teacher_id', teacher_id), 'activity_id')
    return sorted((lesson for lesson in lessons if belongs(lesson)), key=lambda lesson: lesson.get('created_at') or '')


def lesson_rows(supabase, lessons: List[dict], student_ids: List[str], columns: str = ROW_COLUMNS) -> List[dict]:
    """How each student is doing in each lesson."""
    wanted, rows = set(student_ids), []
    for ids in groups([lesson['activity_id'] for lesson in lessons]):
        def query():
            found = supabase.table('student_activities').select(columns).in_('activity_id', ids)
            return found.eq('student_id', student_ids[0]) if len(student_ids) == 1 else found
        rows.extend(row for row in every_row(query, 'student_activity_id') if row['student_id'] in wanted)
    return [tidy(row) for row in rows]


def tidy(row: dict) -> dict:
    times = [found for found in (moment(row.get(key)) for key in ('started_at', 'completed_at', 'last_saved')) if found]
    status = 'completed' if row.get('status') in FINISHED else 'in_progress' if row.get('status') == 'in_progress' or times else 'assigned'
    return {
        **{key: value for key, value in row.items() if key not in ('student_activity_id', 'last_saved')},
        'status': status,
        'score': float(row['score']) if status == 'completed' and row.get('score') is not None else None,
        'active_seconds': whole(row.get('active_seconds')),
        'messages_sent': whole(row.get('messages_sent')),
        'last_activity_at': max(times).isoformat() if times else None
    }


def summary(rows: List[dict]) -> Dict[str, Any]:
    scores = [row['score'] for row in rows if row['score'] is not None]
    times = [row['active_seconds'] for row in rows if row['active_seconds'] is not None]
    return {
        'total_activities': len(rows),
        'started_activities': sum(row['status'] != 'assigned' for row in rows),
        'completed_activities': sum(row['status'] == 'completed' for row in rows),
        'scored_activities': len(scores),
        'average_score': round(sum(scores) / len(scores), 2) if scores else 0,
        # None when no time was recorded, which is not the same as no time spent
        'active_seconds': sum(times) if times else None,
        'average_active_seconds': round(sum(times) / len(times)) if times else None,
        'last_activity_date': max((row['last_activity_at'] for row in rows if row['last_activity_at']), key=moment, default=None)
    }


def class_progress(supabase, classroom_id: str, teacher_id: str) -> dict:
    """Everything on the class analytics page and in its download."""
    enrollments = supabase.table('student_enrollments').select('student_id').eq('classroom_id', classroom_id).execute().data or []
    student_ids = list(dict.fromkeys(enrollment['student_id'] for enrollment in enrollments))
    lessons = class_lessons(supabase, classroom_id, teacher_id) if student_ids else []
    rows = lesson_rows(supabase, lessons, student_ids) if lessons else []

    people = {}
    for ids in groups(student_ids):
        people.update({person['id']: person for person in supabase.table('users').select('id, name, email').in_('id', ids).execute().data or []})

    students = []
    for student_id in student_ids:
        person = people.get(student_id, {})
        students.append({
            'student_id': student_id,
            'name': person.get('name') or person.get('email') or 'Unknown',
            'email': person.get('email') or '',
            **summary([row for row in rows if row['student_id'] == student_id])
        })
    students.sort(key=lambda student: (-student['average_score'], student['name'].lower()))

    whole_class = summary(rows)
    last_week = datetime.now(timezone.utc) - timedelta(days=7)
    return {
        'metrics': {
            'total_students': len(students),
            'active_students': sum(bool(student['last_activity_date']) and moment(student['last_activity_date']) >= last_week for student in students),
            'total_activities_assigned': whole_class['total_activities'],
            'started_activities': whole_class['started_activities'],
            'completed_activities': whole_class['completed_activities'],
            'average_score': whole_class['average_score'],
            'active_seconds': whole_class['active_seconds']
        },
        'student_performance': students,
        'lessons': [{
            'activity_id': lesson['activity_id'],
            'title': lesson.get('title') or 'Untitled Activity',
            **summary([row for row in rows if row['activity_id'] == lesson['activity_id']])
        } for lesson in lessons],
        'records': rows
    }


def student_progress(supabase, classroom_id: str, teacher_id: str, student_id: str) -> dict:
    """One student's lessons in this class, newest work first."""
    lessons = {lesson['activity_id']: lesson for lesson in class_lessons(supabase, classroom_id, teacher_id)}
    rows = lesson_rows(supabase, list(lessons.values()), [student_id], f'{ROW_COLUMNS}, feedback') if lessons else []
    rows.sort(key=lambda row: row['last_activity_at'] and moment(row['last_activity_at']).timestamp() or 0, reverse=True)
    totals, scores = summary(rows), [row['score'] for row in rows if row['score'] is not None]
    return {
        'summary': {
            **totals,
            'in_progress_activities': totals['started_activities'] - totals['completed_activities'],
            'assigned_activities': totals['total_activities'] - totals['started_activities'],
            'highest_score': max(scores, default=None),
            'lowest_score': min(scores, default=None),
            'completion_rate': round(totals['completed_activities'] / len(rows) * 100, 2) if rows else 0
        },
        'activity_breakdown': [{
            **{key: value for key, value in row.items() if key != 'student_id'},
            'title': lessons[row['activity_id']].get('title') or 'Untitled Activity',
            'activity_type': lessons[row['activity_id']].get('activity_type') or 'quiz',
            'difficulty': lessons[row['activity_id']].get('difficulty') or 'intermediate'
        } for row in rows]
    }
