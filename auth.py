"""
Kapsul Authentication
======================
Simple email/password auth using Supabase.
No JWT library needed — we generate a UUID token and store it.
Admin bypass: any request to /api/v1/admin/* is allowed without token.
"""

from __future__ import annotations
import datetime
import hashlib
import logging
import secrets
import os
from typing import Optional
from db import get_db

logger = logging.getLogger(__name__)

def hash_password(password: str) -> str:
    """SHA-256 hash with salt."""
    salt = os.getenv("PASSWORD_SALT", "kapsul_salt_2026")
    return hashlib.sha256(f"{salt}{password}".encode()).hexdigest()

def generate_token() -> str:
    return secrets.token_urlsafe(32)


def _token_expires_at() -> str:
    return (
        datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=30)
    ).isoformat()


def _persist_auth_token(db, user_id: str, token: str) -> Optional[str]:
    """Insert auth token and confirm verify_token can read it back. Returns error or None."""
    expires_at = _token_expires_at()
    try:
        ins = db.table("auth_tokens").insert({
            "user_id": user_id,
            "token": token,
            "expires_at": expires_at,
        }).execute()
    except Exception as e:
        logger.error("[auth] auth_tokens insert failed user_id=%s: %s", user_id, e)
        return "Impossible de créer la session. Réessayez."

    if not getattr(ins, "data", None):
        logger.error("[auth] auth_tokens insert returned empty data user_id=%s", user_id)
        return "Session non enregistrée (réponse vide). Réessayez."

    logger.info(
        "[auth] auth_tokens insert ok user_id=%s token_prefix=%s rows=%d",
        user_id,
        token[:8],
        len(ins.data),
    )

    verified = verify_token(token)
    if not verified:
        logger.error(
            "[auth] auth_tokens inserted but verify_token failed user_id=%s token_prefix=%s",
            user_id,
            token[:8],
        )
        return "Session créée mais non vérifiable. Réessayez ou contactez le support."

    return None

def register_user(email: str, password: str, full_name: str,
                  institution: str = "", role: str = "student") -> dict:
    """Register a new account. Returns {success, user_id, token, error}."""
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
        allowed_roles = {"student", "professor", "admin"}
        user_role = (role or "student").strip().lower()
        if user_role not in allowed_roles:
            user_role = "student"

        res = db.table("kapsul_users").insert({
            "email":         email.lower().strip(),
            "password_hash": pw_hash,
            "full_name":     full_name.strip(),
            "role":          user_role,
            "institution":   institution,
            "fiche_signals_enabled": user_role in ("admin", "professor"),
        }).execute()

        user = res.data[0]
        user_id = user["id"]

        # Create auth token
        token = generate_token()
        token_err = _persist_auth_token(db, user_id, token)
        if token_err:
            return {"success": False, "error": token_err}

        return {
            "success":   True,
            "user_id":   user_id,
            "token":     token,
            "full_name": full_name,
            "email":     email.lower().strip(),
            "role":      user_role,
            "onboarding_completed": False,
            "onboarding_skipped": False,
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


def get_all_users_for_analytics(role_filter: str = "student") -> list[dict]:
    """Teacher/admin: list student accounts (cohort scoping deferred — all students)."""
    db = get_db()
    if not db:
        return []
    try:
        q = db.table("kapsul_users").select(
            "id,email,full_name,institution,status,created_at,last_login_at,login_count,role",
        ).order("created_at", desc=True)
        if role_filter:
            q = q.eq("role", role_filter)
        users = q.execute()
        rows = users.data or []
        if not rows:
            return []

        user_ids = [str(r["id"]) for r in rows if r.get("id")]
        session_counts = {uid: 0 for uid in user_ids}
        last_activity: dict[str, str | None] = {}

        if user_ids:
            try:
                sess = (
                    db.table("student_sessions")
                    .select("user_id")
                    .in_("user_id", user_ids)
                    .execute()
                )
                for row in sess.data or []:
                    uid = str(row.get("user_id") or "")
                    if uid in session_counts:
                        session_counts[uid] += 1
            except Exception:
                pass

            try:
                ev = (
                    db.table("learning_events")
                    .select("user_id,created_at")
                    .in_("user_id", user_ids)
                    .order("created_at", desc=True)
                    .execute()
                )
                for row in ev.data or []:
                    uid = str(row.get("user_id") or "")
                    if uid and uid not in last_activity:
                        last_activity[uid] = row.get("created_at")
            except Exception:
                pass

        for student in rows:
            uid = str(student.get("id") or "")
            student["session_count"] = session_counts.get(uid, 0)
            student["last_activity_at"] = last_activity.get(uid)
        return rows
    except Exception as e:
        print(f"[auth] get_all_users_for_analytics failed: {e}")
        return []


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
        token_err = _persist_auth_token(db, str(user["id"]), token)
        if token_err:
            return {"success": False, "error": token_err}

        flags = get_onboarding_status(str(user["id"])) or _onboarding_defaults()

        return {
            "success":   True,
            "user_id":   user["id"],
            "token":     token,
            "full_name": user["full_name"],
            "email":     user["email"],
            "role":      user["role"],
            "onboarding_completed": bool(flags.get("onboarding_completed")),
            "onboarding_skipped": bool(flags.get("onboarding_skipped")),
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


_PROFILE_SELECT = (
    "onboarding_completed, onboarding_completed_at, onboarding_skipped, "
    "declared_goal, initial_confidence, helper_mode_enabled, dismissed_tips, "
    "fiche_signals_enabled"
)


def _onboarding_defaults() -> dict:
    return {
        "onboarding_completed": False,
        "onboarding_skipped": False,
        "onboarding_completed_at": None,
        "declared_goal": None,
        "initial_confidence": None,
        "helper_mode_enabled": True,
        "dismissed_tips": [],
        "fiche_signals_enabled": False,
    }


def _normalize_profile_row(row: Optional[dict]) -> dict:
    """Map kapsul_users columns to frontend profile shape."""
    base = _onboarding_defaults()
    if not row:
        return base
    dismissed = row.get("dismissed_tips")
    if dismissed is None:
        dismissed = []
    elif not isinstance(dismissed, list):
        dismissed = list(dismissed)
    completed_at = row.get("onboarding_completed_at")
    completed = bool(row.get("onboarding_completed"))
    return {
        "onboarding_completed": completed,
        "onboarding_skipped": bool(row.get("onboarding_skipped")),
        "onboarding_completed_at": completed_at,
        "onboarding_goal": row.get("declared_goal"),
        "onboarding_level": row.get("initial_confidence"),
        "declared_goal": row.get("declared_goal"),
        "initial_confidence": row.get("initial_confidence"),
        "helper_mode_enabled": row.get("helper_mode_enabled", True) is not False,
        "dismissed_tips": dismissed,
        "fiche_signals_enabled": row.get("fiche_signals_enabled") is True,
    }


def _attach_profile(user: dict) -> dict:
    """Merge server-side profile onto a user dict."""
    if not user or not user.get("id"):
        return user
    profile = get_student_profile(str(user["id"]))
    flags = profile if profile is not None else _onboarding_defaults()
    user["onboarding_completed"] = bool(flags.get("onboarding_completed"))
    user["onboarding_skipped"] = bool(flags.get("onboarding_skipped"))
    user["onboarding_completed_at"] = flags.get("onboarding_completed_at")
    user["onboarding_goal"] = flags.get("onboarding_goal")
    user["onboarding_level"] = flags.get("onboarding_level")
    user["helper_mode_enabled"] = flags.get("helper_mode_enabled", True) is not False
    user["dismissed_tips"] = flags.get("dismissed_tips") or []
    user["fiche_signals_enabled"] = flags.get("fiche_signals_enabled") is True
    return user


def _attach_onboarding(user: dict) -> dict:
    return _attach_profile(user)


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
                     .select(f"id, email, full_name, role, institution, {_PROFILE_SELECT}")\
                     .eq("id", row["user_id"])\
                     .limit(1)\
                     .execute()
        if not user_res.data:
            return None
        return _attach_profile(user_res.data[0])
    except Exception:
        # Columns may not exist yet — fall back to base profile + default flags
        try:
            user_res = db.table("kapsul_users")\
                         .select("id, email, full_name, role, institution")\
                         .eq("id", row["user_id"])\
                         .limit(1)\
                         .execute()
            if not user_res.data:
                return None
            return _attach_onboarding(user_res.data[0])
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


def get_onboarding_status(user_id: str) -> Optional[dict]:
    """Lightweight onboarding gate check for Hub render."""
    return get_student_profile(user_id)


def get_student_profile(user_id: str) -> Optional[dict]:
    """Fetch onboarding + helper profile fields for a student."""
    db = get_db()
    if not db:
        return None
    try:
        res = db.table("kapsul_users")\
                .select(_PROFILE_SELECT)\
                .eq("id", user_id)\
                .limit(1)\
                .execute()
        if res.data:
            return _normalize_profile_row(res.data[0])
        return None
    except Exception as e:
        print(f"[auth] get_student_profile failed: {e}")
        try:
            exists = db.table("kapsul_users").select("id").eq("id", user_id).limit(1).execute()
            if exists.data:
                return _onboarding_defaults()
        except Exception:
            pass
        return None


def update_onboarding(
    user_id: str,
    *,
    skipped: bool = False,
    declared_goal: Optional[str] = None,
    onboarding_goal: Optional[str] = None,
    preferred_learning_mode: Optional[str] = None,
    initial_confidence: Optional[str] = None,
    onboarding_level: Optional[str] = None,
    helper_mode_enabled: Optional[bool] = None,
    reset_completed: bool = False,
) -> dict:
    """Persist onboarding completion (single write at end of flow)."""
    db = get_db()
    if not db:
        return {"success": False, "error": "Database not available"}
    goal = onboarding_goal if onboarding_goal is not None else declared_goal
    level = onboarding_level if onboarding_level is not None else initial_confidence
    try:
        updates: dict = {}
        if reset_completed:
            updates["onboarding_completed"] = False
            updates["onboarding_completed_at"] = None
        else:
            updates["onboarding_completed"] = True
            updates["onboarding_completed_at"] = "now()"
            updates["onboarding_skipped"] = skipped
            if goal is not None:
                updates["declared_goal"] = goal
            if level is not None:
                updates["initial_confidence"] = level
            if preferred_learning_mode is not None:
                updates["preferred_learning_mode"] = preferred_learning_mode
            if helper_mode_enabled is not None:
                updates["helper_mode_enabled"] = helper_mode_enabled

        db.table("kapsul_users").update(updates).eq("id", user_id).execute()
        return {"success": True}
    except Exception as e:
        return {"success": False, "error": str(e)}


def update_student_profile(
    user_id: str,
    *,
    helper_mode_enabled: Optional[bool] = None,
    dismissed_tips: Optional[list] = None,
) -> dict:
    """Persist helper-mode toggle or dismissed tip IDs."""
    db = get_db()
    if not db:
        return {"success": False, "error": "Database not available"}
    try:
        updates: dict = {}
        if helper_mode_enabled is not None:
            updates["helper_mode_enabled"] = helper_mode_enabled
        if dismissed_tips is not None:
            updates["dismissed_tips"] = dismissed_tips
        if not updates:
            return {"success": True}
        db.table("kapsul_users").update(updates).eq("id", user_id).execute()
        return {"success": True}
    except Exception as e:
        return {"success": False, "error": str(e)}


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
