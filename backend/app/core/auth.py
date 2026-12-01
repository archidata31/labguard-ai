
from datetime import datetime, timezone

import jwt

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import decode_access_token
from backend.app.models.user import User
from backend.app.models.token_session import TokenSession


bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db)
):
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token",
        headers={"WWW-Authenticate": "Bearer"}
    )

    if not credentials:
        raise unauthorized

    try:
        payload = decode_access_token(credentials.credentials)

        user_id = int(payload["sub"])
        token_id = payload["jti"]

    except (jwt.InvalidTokenError, KeyError, ValueError, TypeError):
        raise unauthorized

    session = db.query(TokenSession).filter(
        TokenSession.jti == token_id,
        TokenSession.user_id == user_id
    ).first()

    if not session:
        raise unauthorized

    if session.revoked_at is not None:
        raise unauthorized

    if session.expires_at <= datetime.now(timezone.utc).replace(tzinfo=None):
        raise unauthorized

    user = db.query(User).filter(
        User.id == user_id,
        User.is_active == True
    ).first()

    if not user:
        raise unauthorized

    return user
