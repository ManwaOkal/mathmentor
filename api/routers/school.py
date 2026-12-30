"""
School endpoints. A school's administrators invite its teachers with single-use links, give its
students one code to join with (api/routers/student.py), and see who teaches what.
Schools themselves are created by the site administrator (api/routers/admin.py).

The rules that must hold when two people act at once live in the database
(supabase/migrations/016 to 020), which also gives and removes teacher access.
"""
import secrets
from datetime import datetime, timezone
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, constr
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
}


class CreateInviteRequest(BaseModel):
    name: constr(strip_whitespace=True, min_length=1, max_length=100)


class JoinSchoolRequest(BaseModel):
    code: constr(min_length=1, max_length=100)


class ChangeMemberRequest(BaseModel):
    role: Literal['admin', 'teacher']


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


def people(supabase, members: list) -> list:
    """Who these members of schools are, administrators first."""
    found = {}
    for ids in groups([member['user_id'] for member in members]):
        found.update({person['id']: person for person in supabase.table('users').select('id, name, email').in_('id', ids).execute().data or []})
    listed = [{
        'user_id': member['user_id'],
        'school_id': member['school_id'],
        'name': found.get(member['user_id'], {}).get('name') or 'Unknown',
        'email': found.get(member['user_id'], {}).get('email') or '',
        'role': member['role'],
        'joined_at': member['joined_at'],
    } for member in members]
    return sorted(listed, key=lambda person: (person['role'] != 'admin', person['name'].casefold()))


def classes_of(supabase, teacher_ids: list) -> list:
    """The classes these teachers have made, by name."""
    classes = []
    for ids in groups(teacher_ids):
        classes += every_row(lambda: supabase.table('classrooms').select('classroom_id, teacher_id, name').in_('teacher_id', ids), 'classroom_id')
    return sorted(classes, key=lambda row: row['name'].casefold())


def with_teaching(supabase, school_id: str, everyone: list) -> dict:
    """The school's people with the classes each one teaches, and how many students the school has."""
    staff = {person['user_id'] for person in everyone}
    classes = classes_of(supabase, list(staff))
    inside = {row['classroom_id']: set() for row in classes}
    for ids in groups(list(inside)):
        for row in every_row(lambda: supabase.table('student_enrollments').select('enrollment_id, classroom_id, student_id').in_('classroom_id', ids), 'enrollment_id'):
            inside[row['classroom_id']].add(row['student_id'])
    joined = every_row(lambda: supabase.table('school_students').select('student_id').eq('school_id', school_id), 'student_id')
    # A class's own code also lets students in, and a teacher may have tried the school's code
    students = {row['student_id'] for row in joined}.union(*inside.values()) - staff
    return {
        'people': [{**person, 'classes': [
            {'classroom_id': row['classroom_id'], 'name': row['name'], 'students': len(inside[row['classroom_id']] - staff)}
            for row in classes if row['teacher_id'] == person['user_id']
        ]} for person in everyone],
        'students': len(students),
    }


@router.get("")
def get_my_school(user: dict = Depends(get_signed_in_user)):
    """The school this person belongs to. Administrators also get its student code, people and open invites."""
    supabase = get_supabase_client()
    member = membership(supabase, user['id'])
    if not member:
        enrolled = supabase.table('student_enrollments').select('enrollment_id').eq('student_id', user['id']).limit(1).execute().data
        return {'school': None, 'is_student': bool(enrolled)}
    
    school_id, is_admin = member['school_id'], member['role'] == 'admin'
    school = supabase.table('schools').select('school_id, name, join_code').eq('school_id', school_id).limit(1).execute().data[0]
    members = every_row(lambda: supabase.table('school_members').select('user_id, school_id, role, joined_at').eq('school_id', school_id), 'user_id')
    everyone = people(supabase, members)
    if not is_admin:
        admins = [{'name': person['name'], 'email': person['email']} for person in everyone if person['role'] == 'admin']
        return {'school': {'school_id': school_id, 'name': school['name']}, 'role': 'teacher', 'admins': admins}
    
    invites = supabase.table('school_invites').select('invite_id, name, role, code, created_at, expires_at, used_at').eq('school_id', school_id).order('created_at', desc=True).limit(500).execute().data or []
    return {
        'school': school,
        'role': 'admin',
        'user_id': user['id'],
        **with_teaching(supabase, school_id, everyone),
        'invites': [invite for invite in invites if not invite_problem(invite)],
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
