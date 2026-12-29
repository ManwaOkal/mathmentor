"""
Checks that a sign-in token is genuine, by asking Supabase who it belongs to.
"""
import os
import re
import time
from typing import Any, Dict, Optional, Tuple

import httpx
from fastapi import HTTPException

# A page sends several requests at once, so remember each token briefly
REMEMBER_SECONDS = 60
MAX_REMEMBERED = 5000
_remembered: Dict[str, Tuple[float, Dict[str, Any]]] = {}


def verify_supabase_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Find out who a sign-in token belongs to.
    
    Args:
        token: Access token from Supabase Auth
        
    Returns:
        Dict with id, email, user_metadata and role, or None if the token is not genuine or has expired
        
    Raises:
        HTTPException: 503 if Supabase could not be asked. The user may well be signed in.
    """
    if not isinstance(token, str) or not re.fullmatch(r'[\w-]+\.[\w-]+\.[\w-]+', token, re.ASCII):
        return None
    
    now = time.time()
    until, user_info = _remembered.get(token, (0, None))
    if until > now:
        return user_info
    
    try:
        response = httpx.get(
            f"{os.environ['SUPABASE_URL'].rstrip('/')}/auth/v1/user",
            headers={'apikey': os.environ['SUPABASE_SERVICE_ROLE_KEY'], 'Authorization': f'Bearer {token}'},
            timeout=10
        )
        if response.status_code in (401, 403, 404):
            # Our own key being refused looks similar, so leave a trace of the reason
            print(f"Sign-in refused by Supabase ({response.status_code}): {response.text[:200]}")
            return None
        response.raise_for_status()
        user = response.json()
        user_info = {
            'id': user['id'],
            'email': user.get('email'),
            'user_metadata': user.get('user_metadata') or {},
            # Only the server can change app_metadata. People can edit user_metadata themselves.
            'role': str((user.get('app_metadata') or {}).get('role') or 'student')
        }
    except (httpx.HTTPError, KeyError, ValueError) as error:
        print(f"Could not check a sign-in with Supabase: {type(error).__name__}: {error}")
        raise HTTPException(status_code=503, detail="We couldn't check your sign-in just now. Please try again.")
    
    if len(_remembered) >= MAX_REMEMBERED:
        _remembered.clear()
    _remembered[token] = (now + REMEMBER_SECONDS, user_info)
    return user_info


def forget_user(user_id: str) -> None:
    """Ask Supabase about this person afresh next time, because their role has just changed."""
    for token, (_, user_info) in list(_remembered.items()):
        if user_info['id'] == user_id:
            _remembered.pop(token, None)
