"""
Kapsul Authentication
======================
Simple email/password auth using Supabase.
No JWT library needed — we generate a UUID token and store it.
Admin bypass: any request to /api/v1/admin/* is allowed without token.
"""

from __future__ import annotations
import hashlib
import secrets
import os
from typing import Optional
from db import get_db

def hash_password(password: str) -> str:
    """SHA-256 hash with salt."""
    salt = os.getenv("PASSWORD_SALT", "kapsul_salt_2026")
    return hashlib.sha256(f"{salt}{password}".encode()).hexdigest()

def generate_token() -> str:
    return secrets.token_urlsafe(32)

def register_user(email: str, password: str, full_name: str,
                  institution: str = "") -> dict:
    """Register a new student. Returns {success, user_id, token, error}."""
    db = get_db()
    if not db:
        return {"success": False, "error": "Database not available"}
    try:
        # Check if email already exists
        existing = db.table("kapsul_users")\
                     .select("id")\
                     .eq("email", email.lower().strip())\
                     .execute()
        if existing.data:
            return {"success": False, "error": "Cette adresse email est déjà utilisée."}

        # Create user
        pw_hash = hash_password(password)
        res = db.table("kapsul_users").insert({
            "email":         email.lower().strip(),
            "password_hash": pw_hash,
            "full_name":     full_name.strip(),
            "role":          "student",
            "institution":   institution,
        }).execute()

        user = res.data[0]
        user_id = user["id"]

        # Create auth token
        token = generate_token()
        db.table("auth_tokens").insert({
            "user_id": user_id,
            "token":   token,
        }).execute()

        return {
            "success":   True,
            "user_id":   user_id,
            "token":     token,
            "full_name": full_name,
            "email":     email.lower().strip(),
            "role":      "student",
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


def login_user(email: str, password: str) -> dict:
    """Login existing user. Returns {success, user_id, token, error}."""
    db = get_db()
    if not db:
        return {"success": False, "error": "Database not available"}
    try:
        normalized_email = email.lower().strip()
        res = db.table("kapsul_users")\
                .select("*")\
                .eq("email", normalized_email)\
                .limit(1)\
                .execute()

        if not res.data:
            return {"success": False, "error": "Email ou mot de passe incorrect."}

        user = res.data[0]
        pw_hash = hash_password(password)
        if user.get("password_hash") != pw_hash:
            return {"success": False, "error": "Email ou mot de passe incorrect."}
        if user.get("status") == "disabled":
            return {"success": False, "error": "Ce compte a été désactivé."}

        # Update login stats
        db.table("kapsul_users").update({
            "last_login_at": "now()",
            "login_count":   (user.get("login_count") or 0) + 1,
        }).eq("id", user["id"]).execute()

        # Create new token
        token = generate_token()
        db.table("auth_tokens").insert({
            "user_id": user["id"],
            "token":   token,
        }).execute()

        return {
            "success":   True,
            "user_id":   user["id"],
            "token":     token,
            "full_name": user["full_name"],
            "email":     user["email"],
            "role":      user["role"],
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


def verify_token(token: str) -> Optional[dict]:
    """Verify a token and return user dict, or None if invalid."""
    if not token:
        return None
    db = get_db()
    if not db:
        return None
    try:
        res = db.table("auth_tokens")\
                .select("user_id, expires_at")\
                .eq("token", token)\
                .limit(1)\
                .execute()
        if not res.data:
            return None

        import datetime
        row = res.data[0]
        expires = datetime.datetime.fromisoformat(
            row["expires_at"].replace("Z", "+00:00")
        )
        if expires < datetime.datetime.now(datetime.timezone.utc):
            return None

        user_res = db.table("kapsul_users")\
                     .select("id, email, full_name, role, institution")\
                     .eq("id", row["user_id"])\
                     .limit(1)\
                     .execute()
        return user_res.data[0] if user_res.data else None
    except Exception:
        return None


def logout_token(token: str) -> bool:
    """Delete a token (logout)."""
    db = get_db()
    if not db:
        return False
    try:
        db.table("auth_tokens").delete().eq("token", token).execute()
        return True
    except Exception:
        return False


def get_all_students() -> list[dict]:
    """Admin: get all student accounts with session stats."""
    db = get_db()
    if not db:
        return []
    try:
        users = db.table("kapsul_users")\
                  .select("id,email,full_name,institution,status,created_at,last_login_at,login_count")\
                  .eq("role", "student")\
                  .order("created_at", desc=True)\
                  .execute()
        students = users.data or []

        # Enrich with session counts
        for student in students:
            try:
                s = db.table("student_sessions")\
                      .select("id", count="exact")\
                      .eq("user_id", student["id"])\
                      .execute()
                student["session_count"] = s.count or 0
                student["message_count"] = 0
            except Exception:
                student["session_count"] = 0
                student["message_count"] = 0

        return students
    except Exception as e:
        print(f"[auth] get_all_students failed: {e}")
        return []
