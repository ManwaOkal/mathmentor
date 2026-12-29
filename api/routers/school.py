"""
School endpoints. A school's administrators invite its teachers with single-use links,
and list its grades and classes.
Schools themselves are created by the site administrator (api/routers/admin.py).

The rules that must hold when two people act at once live in the database
(supabase/migrations/016 to 019), which also gives and removes teacher access.
"""
import secrets
from datetime import datetime, timezone
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, conlist, constr
from postgrest.exceptions import APIError

from lib.jwt_verify import forget_user, verify_supabase_token
from lib.supabase_client import get_supabase_client
from tutoring.progress import every_row, groups, moment

router = APIRouter(prefix="/api/school", tags=["school"])

PROBLEMS = {
    'already_in_school': (409, "You already belong to a school. Ask us if you need to move."),
    'invite_not_found': (404, "We couldn't find this invite. Please ask your school for a new link."),
    'invite_used': (410, "This invite has already been used. Please ask your school for a new link."),
    'invite_expired': (410, "This invite has expired. Please ask your school for a new link."),
    'not_school_admin': (403, "Only a school administrator can do this."),
    'member_not_found': (404, "This person is no longer in your school."),
    'last_admin': (409, "A school needs at least one administrator. Make someone else one first."),
    'class_not_found': (404, "This class is no longer on your list."),
    'class_has_teacher': (409, "This class has a teacher already. Once the new teacher has joined, you can give it to them."),
    'invite_closed': (409, "This invite isn't open any more. They may have just joined, or it has run out."),
    'class_in_use': (409, "This class already has students or lessons, so it can't be deleted."),
}


class CreateInviteRequest(BaseModel):
    name: constr(strip_whitespace=True, min_length=1, max_length=100)


class JoinSchoolRequest(BaseModel):
    code: constr(min_length=1, max_length=100)


class ChangeMemberRequest(BaseModel):
    role: Literal['admin', 'teacher']


class CreateGradeRequest(BaseModel):
    name: constr(strip_whitespace=True, min_length=1, max_length=60)


class CreateClassesRequest(BaseModel):
    grade_id: UUID
    names: conlist(constr(strip_whitespace=True, min_length=1, max_length=100), min_length=1, max_length=40)


class ClassTeacherRequest(BaseModel):
    """Someone at the school, or the invite of someone who hasn't joined yet."""
    user_id: Optional[UUID] = None
    invite_id: Optional[UUID] = None


def problem(reason: str) -> HTTPException:
    status, detail = PROBLEMS[reason]
    return HTTPException(status_code=status, detail=detail)


def get_signed_in_user(authorization: Optional[str] = Header(None)) -> dict:
    """Anyone with an account, whatever their role."""
    user = verify_supabase_token((authorization or '').replace('Bearer ', '', 1))
    if not user:
        raise HTTPException(status_code=401, detail="Please sign in first.")
    return user


def run(supabase, function: str, values: dict):
    """Run one of the functions in the school migrations, turning its refusals into words."""
    try:
        return supabase.rpc(function, values).execute().data
    except APIError as error:
        if error.message in PROBLEMS:
            raise problem(error.message)
        raise


def membership(supabase, user_id: str) -> Optional[dict]:
    rows = supabase.table('school_members').select('school_id, role').eq('user_id', user_id).limit(1).execute().data
    return rows[0] if rows else None


def administered_school(supabase, user_id: str) -> str:
    member = membership(supabase, user_id)
    if not member or member['role'] != 'admin':
        raise problem('not_school_admin')
    return member['school_id']


def invite_problem(invite: Optional[dict]) -> Optional[str]:
    if not invite:
        return 'invite_not_found'
    if invite['used_at']:
        return 'invite_used'
    return 'invite_expired' if moment(invite['expires_at']) < datetime.now(timezone.utc) else None


def new_invite(supabase, school_id: str, name: str, role: str, invited_by: str) -> dict:
    return supabase.table('school_invites').insert({
        'school_id': school_id,
        'name': ' '.join(name.split()),
        'role': role,
        'code': secrets.token_urlsafe(18),
        'invited_by': invited_by,
    }).execute().data[0]


def people(supabase, members: list, with_classes: bool = False) -> list:
    """Who these members of schools are, administrators first, and how many classes and students each has if asked."""
    found, classes, students = {}, {}, {}
    for ids in groups([member['user_id'] for member in members]):
        found.update({person['id']: person for person in supabase.table('users').select('id, name, email').in_('id', ids).execute().data or []})
        if with_classes:
            for row in every_row(lambda: supabase.table('classrooms').select('classroom_id, teacher_id').in_('teacher_id', ids), 'classroom_id'):
                classes[row['classroom_id']] = row['teacher_id']
    for ids in groups(list(classes)):
        for row in every_row(lambda: supabase.table('student_enrollments').select('enrollment_id, classroom_id, student_id').in_('classroom_id', ids), 'enrollment_id'):
            students.setdefault(classes[row['classroom_id']], set()).add(row['student_id'])
    
    owners = list(classes.values())
    listed = [{
        'user_id': member['user_id'],
        'school_id': member['school_id'],
        'name': found.get(member['user_id'], {}).get('name') or 'Unknown',
        'email': found.get(member['user_id'], {}).get('email') or '',
        'role': member['role'],
        'joined_at': member['joined_at'],
        'classes': owners.count(member['user_id']),
        'students': len(students.get(member['user_id'], ())),
    } for member in members]
    return sorted(listed, key=lambda person: (person['role'] != 'admin', person['name'].casefold()))


@router.get("")
def get_my_school(user: dict = Depends(get_signed_in_user)):
    """The school this person belongs to. Administrators also get its people and open invites."""
    supabase = get_supabase_client()
    member = membership(supabase, user['id'])
    if not member:
        enrolled = supabase.table('student_enrollments').select('enrollment_id').eq('student_id', user['id']).limit(1).execute().data
        return {'school': None, 'is_student': bool(enrolled)}
    
    school_id, is_admin = member['school_id'], member['role'] == 'admin'
    school = supabase.table('schools').select('school_id, name').eq('school_id', school_id).limit(1).execute().data[0]
    members = every_row(lambda: supabase.table('school_members').select('user_id, school_id, role, joined_at').eq('school_id', school_id), 'user_id')
    everyone = people(supabase, members, with_classes=is_admin)
    if not is_admin:
        admins = [{'name': person['name'], 'email': person['email']} for person in everyone if person['role'] == 'admin']
        return {'school': school, 'role': 'teacher', 'admins': admins}
    
    invites = supabase.table('school_invites').select('invite_id, name, role, code, created_at, expires_at, used_at').eq('school_id', school_id).order('created_at', desc=True).limit(500).execute().data or []
    invites = [invite for invite in invites if not invite_problem(invite)]
    return {
        'school': school,
        'role': 'admin',
        'user_id': user['id'],
        'people': everyone,
        'grades': grade_list(supabase, school_id, everyone, invites),
        'invites': invites,
    }


@router.post("/invites")
def create_invite(request: CreateInviteRequest, user: dict = Depends(get_signed_in_user)):
    """Make a link that lets one teacher join. It works once, for 14 days."""
    supabase = get_supabase_client()
    return new_invite(supabase, administered_school(supabase, user['id']), request.name, 'teacher', user['id'])


@router.delete("/invites/{invite_id}")
def cancel_invite(invite_id: UUID, user: dict = Depends(get_signed_in_user)):
    """Stop a link from working. Used invites stay as a record."""
    supabase = get_supabase_client()
    school_id = administered_school(supabase, user['id'])
    supabase.table('school_invites').delete().eq('invite_id', str(invite_id)).eq('school_id', school_id).is_('used_at', 'null').execute()
    return {'success': True}


@router.get("/invites/{code}")
def read_invite(code: str):
    """Who an invite is from and for. No sign-in needed: having the link is what allows it."""
    supabase = get_supabase_client()
    invite = (supabase.table('school_invites').select('school_id, name, role, used_at, expires_at').eq('code', code).limit(1).execute().data or [None])[0]
    if invite_problem(invite):
        raise problem(invite_problem(invite))
    school = supabase.table('schools').select('name').eq('school_id', invite['school_id']).limit(1).execute().data[0]
    return {'school_id': invite['school_id'], 'school_name': school['name'], 'name': invite['name'], 'role': invite['role']}


@router.post("/join")
def join_school(request: JoinSchoolRequest, user: dict = Depends(get_signed_in_user)):
    """Use an invite to become a teacher or administrator at a school."""
    school_id = run(get_supabase_client(), 'join_school', {'p_user_id': user['id'], 'p_code': request.code})
    forget_user(user['id'])
    return {'school_id': school_id}


@router.patch("/members/{user_id}")
def change_member(user_id: UUID, request: ChangeMemberRequest, user: dict = Depends(get_signed_in_user)):
    """Make someone an administrator, or a teacher again."""
    run(get_supabase_client(), 'change_school_member', {'p_admin_id': user['id'], 'p_member_id': str(user_id), 'p_role': request.role})
    return {'success': True}


@router.delete("/members/{user_id}")
def remove_member(user_id: UUID, user: dict = Depends(get_signed_in_user)):
    """Take someone out of the school. Their classes and students' work are kept."""
    run(get_supabase_client(), 'change_school_member', {'p_admin_id': user['id'], 'p_member_id': str(user_id), 'p_role': None})
    forget_user(str(user_id))
    return {'success': True}


def grade_list(supabase, school_id: str, everyone: list, invites: list) -> list:
    """The school's grades and the classes in each, with who teaches each class and how students join it."""
    listed = every_row(lambda: supabase.table('school_grades').select('grade_id, name').eq('school_id', school_id), 'grade_id')
    classes = every_row(lambda: supabase.table('school_classes').select('class_id, grade_id, name, classroom_id, invite_id').eq('school_id', school_id), 'class_id')
    rooms, students = {}, {}
    for ids in groups([row['classroom_id'] for row in classes if row['classroom_id']]):
        rooms.update({room['classroom_id']: room for room in supabase.table('classrooms').select('classroom_id, teacher_id, join_code').in_('classroom_id', ids).execute().data or []})
        for row in every_row(lambda: supabase.table('student_enrollments').select('enrollment_id, classroom_id').in_('classroom_id', ids), 'enrollment_id'):
            students[row['classroom_id']] = students.get(row['classroom_id'], 0) + 1
    here = {person['user_id'] for person in everyone}
    invited = {invite['invite_id'] for invite in invites}

    def describe(row: dict) -> dict:
        room = rooms.get(row['classroom_id']) or {}
        return {
            'class_id': row['class_id'],
            'name': row['name'],
            # Someone who has left the school keeps the class until it is given to someone else
            'teacher_id': room.get('teacher_id') if room.get('teacher_id') in here else None,
            'teacher_left': bool(room) and room['teacher_id'] not in here,
            # Someone who will teach it once they join
            'invite_id': row['invite_id'] if not room and row['invite_id'] in invited else None,
            'join_code': room.get('join_code'),
            'students': students.get(row['classroom_id'], 0),
        }

    return [{**grade, 'classes': [describe(row) for row in classes if row['grade_id'] == grade['grade_id']]} for grade in listed]


def add(supabase, table: str, rows: list, already_there: str) -> list:
    try:
        return supabase.table(table).insert(rows).execute().data
    except APIError as error:
        if error.code == '23505':
            raise HTTPException(status_code=409, detail=already_there)
        raise


@router.post("/grades")
def create_grade(request: CreateGradeRequest, user: dict = Depends(get_signed_in_user)):
    supabase = get_supabase_client()
    school_id = administered_school(supabase, user['id'])
    name = ' '.join(request.name.split())
    return add(supabase, 'school_grades', [{'school_id': school_id, 'name': name}], f"{name} is already on your list.")[0]


@router.delete("/grades/{grade_id}")
def delete_grade(grade_id: UUID, user: dict = Depends(get_signed_in_user)):
    """Take a grade off the list, once it has no classes."""
    supabase = get_supabase_client()
    school_id = administered_school(supabase, user['id'])
    try:
        supabase.table('school_grades').delete().eq('grade_id', str(grade_id)).eq('school_id', school_id).execute()
    except APIError as error:
        if error.code == '23503':
            raise HTTPException(status_code=409, detail="This grade still has classes. Delete those first.")
        raise
    return {'success': True}


@router.post("/classes")
def create_classes(request: CreateClassesRequest, user: dict = Depends(get_signed_in_user)):
    """Add classes to a grade. They have no teacher yet."""
    supabase = get_supabase_client()
    school_id = administered_school(supabase, user['id'])
    if not supabase.table('school_grades').select('grade_id').eq('grade_id', str(request.grade_id)).eq('school_id', school_id).limit(1).execute().data:
        raise HTTPException(status_code=404, detail="This grade is no longer on your list.")
    names = {name.casefold(): name for name in (' '.join(name.split()) for name in request.names)}
    rows = [{'school_id': school_id, 'grade_id': str(request.grade_id), 'name': name} for name in names.values()]
    return add(supabase, 'school_classes', rows, "This grade already has a class with that name." if len(rows) == 1 else "This grade already has a class with one of those names.")


@router.put("/classes/{class_id}/teacher")
def set_class_teacher(class_id: UUID, request: ClassTeacherRequest, user: dict = Depends(get_signed_in_user)):
    """Choose who teaches a class. It appears in their classrooms, with a join code for students, now or as soon as they join."""
    if bool(request.user_id) == bool(request.invite_id):
        raise HTTPException(status_code=422, detail="Choose one person to teach this class.")
    who = {'p_admin_id': user['id'], 'p_class_id': str(class_id)}
    if request.user_id:
        run(get_supabase_client(), 'set_class_teacher', {**who, 'p_teacher_id': str(request.user_id)})
    else:
        run(get_supabase_client(), 'plan_class_teacher', {**who, 'p_invite_id': str(request.invite_id)})
    return {'success': True}


@router.delete("/classes/{class_id}")
def delete_class(class_id: UUID, user: dict = Depends(get_signed_in_user)):
    """Take a class off the list, if nobody has started using it."""
    run(get_supabase_client(), 'delete_school_class', {'p_admin_id': user['id'], 'p_class_id': str(class_id)})
    return {'success': True}
