import os
from typing import Optional

from jose import jwt
from jose import JWTError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from dotenv import load_dotenv

load_dotenv()

# --- Configuration -----------------------------------------------------
# These must match however the *auth service* signs its tokens.
# - HS256 -> JWT_SECRET_KEY is the shared secret.
# - RS256/ES256 -> JWT_SECRET_KEY is the auth service's PUBLIC key (PEM string).
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_AUDIENCE = os.getenv("JWT_AUDIENCE")  # optional, set if auth service sets "aud"
JWT_ISSUER = os.getenv("JWT_ISSUER")  # optional, set if auth service sets "iss"

# Which claim carries the role, and what value means "admin".
# Adjust these two if the auth service's token shape is different
# (e.g. claim could be "roles": ["admin", ...] instead of "role": "admin").
ROLE_CLAIM = os.getenv("JWT_ROLE_CLAIM", "role")
ADMIN_ROLE_VALUE = os.getenv("JWT_ADMIN_ROLE_VALUE", "admin")

# auto_error=False so we can return our own 401 with a clear message
# instead of FastAPI's generic "Not authenticated".
bearer_scheme = HTTPBearer(auto_error=False)


def _decode_token(token: str) -> dict:
    if not JWT_SECRET_KEY:
        # Fail loudly at request time rather than silently accepting
        # unverifiable tokens if the service is misconfigured.
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Server auth misconfiguration: JWT_SECRET_KEY is not set",
        )

    decode_kwargs = {"algorithms": [JWT_ALGORITHM]}
    if JWT_AUDIENCE:
        decode_kwargs["audience"] = JWT_AUDIENCE
    if JWT_ISSUER:
        decode_kwargs["issuer"] = JWT_ISSUER

    try:
        return jwt.decode(token, JWT_SECRET_KEY, **decode_kwargs)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token has expired")
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {exc}")


def _has_admin_role(payload: dict) -> bool:
    claim_value = payload.get(ROLE_CLAIM)
    if claim_value is None:
        return False
    if isinstance(claim_value, (list, tuple, set)):
        return ADMIN_ROLE_VALUE in claim_value
    return claim_value == ADMIN_ROLE_VALUE


def get_current_admin(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    """
    FastAPI dependency. Verifies the bearer JWT issued by the auth service
    and requires the admin role/claim to be present.

    Usage:
        @router.get("/", ...)
        def list_warehouses(..., current_admin: dict = Depends(get_current_admin)):
            ...

    Raises:
        401 if the token is missing, malformed, expired, or fails signature check.
        403 if the token is valid but doesn't carry the admin role.
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = _decode_token(credentials.credentials)

    if not _has_admin_role(payload):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin role required",
        )
    return {
    "payload": payload,
    "token": credentials.credentials
}