"""
Site administrator endpoints. The site administrator creates schools, and sends a link to the person
who will run each one. That person then invites the teachers (api/routers/school.py).

An account becomes the site administrator only when its raw_app_meta_data role is set to "admin" in the database.
"""
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, constr

from api.routers.school import CreateInviteRequest, get_signed_in_user, invite_problem, new_invite, people
from lib.supabase_client import get_supabase_client
from tutoring.progress import every_row

router = APIRouter(prefix="/api/admin", tags=["admin"])


class CreateSchoolRequest(BaseModel):
    name: constr(strip_whitespace=True, min_length=2, max_length=150)
    admin_name: constr(strip_whitespace=True, min_length=1, max_length=100)


def get_site_admin(user: dict = Depends(get_signed_in_user)) -> dict:
    if user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Only the MathMentor administrator can do this.")
    return user


@router.get("/schools")
def list_schools(user: dict = Depends(get_site_admin)):
    """Every school, newest first, with who runs it and any administrator links still waiting to be used."""
    supabase = get_supabase_client()
    schools = every_row(lambda: supabase.table('schools').select('school_id, name, created_at'), 'school_id')
    members = every_row(lambda: supabase.table('school_members').select('user_id, school_id, role, joined_at'), 'user_id')
    invites = every_row(lambda: supabase.table('school_invites').select('invite_id, school_id, name, code, expires_at, used_at').eq('role', 'admin'), 'invite_id')
    admins = people(supabase, [member for member in members if member['role'] == 'admin'])
    return [{
        **school,
        'people': sum(member['school_id'] == school['school_id'] for member in members),
        'admins': [{'name': person['name'], 'email': person['email']} for person in admins if person['school_id'] == school['school_id']],
        'invites': [invite for invite in invites if invite['school_id'] == school['school_id'] and not invite_problem(invite)],
    } for school in sorted(schools, key=lambda school: school['created_at'], reverse=True)]


@router.post("/schools")
def create_school(request: CreateSchoolRequest, user: dict = Depends(get_site_admin)):
    """Create a school, with a link for the person who will run it."""
    supabase = get_supabase_client()
    school = supabase.table('schools').insert({'name': ' '.join(request.name.split()), 'created_by': user['id']}).execute().data[0]
    return {'school_id': school['school_id'], 'invite': new_invite(supabase, school['school_id'], request.admin_name, 'admin', user['id'])}


@router.delete("/schools/{school_id}")
def delete_school(school_id: UUID, user: dict = Depends(get_site_admin)):
    """Delete a school that nobody has joined, such as one with a mistake in its name."""
    supabase = get_supabase_client()
    if supabase.table('school_members').select('user_id').eq('school_id', str(school_id)).limit(1).execute().data:
        raise HTTPException(status_code=409, detail="People have already joined this school, so it can't be deleted here.")
    supabase.table('schools').delete().eq('school_id', str(school_id)).execute()
    return {'success': True}


@router.post("/schools/{school_id}/invites")
def invite_administrator(school_id: UUID, request: CreateInviteRequest, user: dict = Depends(get_site_admin)):
    """Make another link to run a school, for when the first has expired or someone new takes over."""
    supabase = get_supabase_client()
    if not supabase.table('schools').select('school_id').eq('school_id', str(school_id)).limit(1).execute().data:
        raise HTTPException(status_code=404, detail="This school no longer exists.")
    return new_invite(supabase, str(school_id), request.name, 'admin', user['id'])


@router.delete("/invites/{invite_id}")
def cancel_administrator_invite(invite_id: UUID, user: dict = Depends(get_site_admin)):
    """Stop an administrator link from working. Used links stay as a record."""
    get_supabase_client().table('school_invites').delete().eq('invite_id', str(invite_id)).eq('role', 'admin').is_('used_at', 'null').execute()
    return {'success': True}
