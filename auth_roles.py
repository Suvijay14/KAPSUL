"""FastAPI dependencies for teacher/admin analytics routes."""

from __future__ import annotations

from fastapi import Header, HTTPException, Request

from auth import verify_token


def bearer_user(authorization: str = Header(default="")) -> dict | None:
    token = authorization.replace("Bearer ", "").strip()
    if not token:
        return None
    return verify_token(token)


def require_teacher_or_admin(authorization: str = Header(default="")) -> dict:
    user = bearer_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    if user.get("role") not in ("professor", "admin"):
        raise HTTPException(status_code=403, detail="Forbidden")
    return user


def require_admin_role(authorization: str = Header(default="")) -> dict:
    user = bearer_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Forbidden")
    return user


def require_admin_or_teacher_bearer(authorization: str = Header(default="")) -> dict:
    """Professor/admin bearer access for institutional endpoints."""
    return require_teacher_or_admin(authorization)
