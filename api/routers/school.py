"""
School endpoints. A school's administrators invite its teachers with single-use links.

The rules that must hold when two people act at once live in the database
(supabase/migrations/016_schools.sql), which also gives and removes teacher access.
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


class CreateSchoolRequest(BaseModel):
    name: constr(strip_whitespace=True, min_length=2, max_length=150)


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
    """Run one of the functions in 016_schools.sql, turning its refusals into words."""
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


def people(supabase, school_id: str, with_classes: bool) -> list:
    """Everyone in a school, administrators first, with how many classes and students each has."""
    members = every_row(lambda: supabase.table('school_members').select('user_id, role, joined_at').eq('school_id', school_id), 'user_id')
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
    everyone = people(supabase, school_id, with_classes=is_admin)
    if not is_admin:
        admins = [{'name': person['name'], 'email': person['email']} for person in everyone if person['role'] == 'admin']
        return {'school': school, 'role': 'teacher', 'admins': admins}
    
    invites = supabase.table('school_invites').select('invite_id, name, code, created_at, expires_at, used_at').eq('school_id', school_id).order('created_at', desc=True).limit(500).execute().data or []
    return {
        'school': school,
        'role': 'admin',
        'user_id': user['id'],
        'people': everyone,
        'invites': [invite for invite in invites if not invite_problem(invite)],
    }


@router.post("")
def create_school(request: CreateSchoolRequest, user: dict = Depends(get_signed_in_user)):
    """Set up a school. Whoever does it becomes its administrator, and can teach there too."""
    school_id = run(get_supabase_client(), 'create_school', {'p_user_id': user['id'], 'p_name': ' '.join(request.name.split())})
    forget_user(user['id'])
    return {'school_id': school_id}


@router.post("/invites")
def create_invite(request: CreateInviteRequest, user: dict = Depends(get_signed_in_user)):
    """Make a link that lets one teacher join. It works once, for 14 days."""
    supabase = get_supabase_client()
    return supabase.table('school_invites').insert({
        'school_id': administered_school(supabase, user['id']),
        'name': ' '.join(request.name.split()),
        'code': secrets.token_urlsafe(18),
        'invited_by': user['id'],
    }).execute().data[0]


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
    invite = (supabase.table('school_invites').select('school_id, name, used_at, expires_at').eq('code', code).limit(1).execute().data or [None])[0]
    if invite_problem(invite):
        raise problem(invite_problem(invite))
    school = supabase.table('schools').select('name').eq('school_id', invite['school_id']).limit(1).execute().data[0]
    return {'school_name': school['name'], 'name': invite['name']}


@router.post("/join")
def join_school(request: JoinSchoolRequest, user: dict = Depends(get_signed_in_user)):
    """Use an invite to become a teacher at a school."""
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
