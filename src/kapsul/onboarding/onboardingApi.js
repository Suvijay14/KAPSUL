import { buildApiUrl } from '../api-base.js';

async function parseJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export async function fetchStudentProfile(userId, token) {
  const res = await fetch(buildApiUrl(`/api/v1/students/${userId}/profile`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('profile fetch failed');
  return res.json();
}

export async function patchOnboarding(userId, token, body) {
  const res = await fetch(buildApiUrl(`/api/v1/students/${userId}/onboarding`), {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  return { ok: res.ok, data };
}

export async function patchProfile(userId, token, body) {
  const res = await fetch(buildApiUrl(`/api/v1/students/${userId}/profile`), {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  return { ok: res.ok, data };
}

export function profileFromUser(user) {
  if (!user) return null;
  return {
    onboarding_completed_at: user.onboarding_completed_at ?? null,
    onboarding_completed: user.onboarding_completed === true,
    onboarding_skipped: user.onboarding_skipped === true,
    onboarding_goal: user.onboarding_goal ?? null,
    onboarding_level: user.onboarding_level ?? null,
    helper_mode_enabled: user.helper_mode_enabled !== false,
    dismissed_tips: Array.isArray(user.dismissed_tips) ? user.dismissed_tips : [],
    fiche_signals_enabled: user.fiche_signals_enabled === true,
  };
}

export function isOnboardingComplete(profile) {
  if (!profile) return false;
  if (profile.onboarding_completed_at) return true;
  return profile.onboarding_completed === true || profile.onboarding_skipped === true;
}

/** Persist a dismissed tip id (shared by HelperTip and HubFirstRunGuide). */
export async function dismissTipForUser(userId, token, profile, setProfile, tipId) {
  if (!userId || !token || !tipId) return { ok: false };
  const current = profile?.dismissed_tips || [];
  if (current.includes(tipId)) return { ok: true };
  const nextTips = [...current, tipId];
  setProfile((prev) => ({ ...prev, dismissed_tips: nextTips }));
  const { ok } = await patchProfile(userId, token, { dismissed_tips: nextTips });
  if (!ok) {
    setProfile((prev) => ({
      ...prev,
      dismissed_tips: (prev?.dismissed_tips || []).filter((id) => id !== tipId),
    }));
  }
  return { ok };
}
