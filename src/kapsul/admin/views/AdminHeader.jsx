import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminIcon } from '../design/primitives.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';
import { AdminLanguageSwitcher } from '../i18n/AdminLanguageSwitcher.jsx';
import { AdminDemoModeToggle } from '../AdminDemoModeToggle.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';
import { fetchAdminStudents, fetchTopDocuments } from '../analytics-api.js';
import { AUDIT_LEARNERS } from './AuditPedagogique.jsx';
import { VIEW_PATHS } from '../adminRoutes.js';
import { filterRealStudents } from '../analytics/computeLearnerProfile.js';

function userInitials(user) {
  const name = user?.full_name || user?.name || user?.email || '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return 'AD';
}

function userDisplayName(user) {
  return user?.full_name || user?.name || user?.email?.split('@')[0] || 'User';
}

function pageMetaKey(activeView) {
  if (activeView === 'export-center') return 'export-center';
  if (activeView === 'ai-activity') return 'ai-activity';
  if (activeView === 'ai-courses') return 'ai-courses';
  if (activeView === 'ai-control') return 'ai-control';
  return activeView;
}

function useAdminSearchData() {
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    fetchAdminStudents()
      .then((data) => setStudents(filterRealStudents(data?.students || [])))
      .catch(() => setStudents([]));
    fetchTopDocuments()
      .then((data) => {
        const items = data?.items ?? data?.documents ?? data ?? [];
        const names = new Map();
        (Array.isArray(items) ? items : []).forEach((doc) => {
          const id = doc.course_id || doc.id;
          const name = doc.display_name || doc.subject || doc.title || doc.name;
          if (id && name) names.set(id, name);
        });
        setCourses([...names.entries()].map(([id, name]) => ({ id, name })));
      })
      .catch(() => setCourses([]));
  }, []);

  return { students, courses, audits: AUDIT_LEARNERS };
}

function SearchDropdown({ results, onSelect, onClose, t }) {
  const ref = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [onClose]);

  if (!results.length) {
    return (
      <div ref={ref} style={{
        position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, zIndex: 60,
        background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12,
        boxShadow: '0 12px 40px rgba(15,23,42,0.12)', padding: 14, fontSize: 13, color: '#6B7280',
      }}>
        {t('header.searchNoResults')}
      </div>
    );
  }

  const grouped = results.reduce((acc, r) => {
    acc[r.category] = acc[r.category] || [];
    acc[r.category].push(r);
    return acc;
  }, {});

  return (
    <div ref={ref} style={{
      position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, zIndex: 60,
      background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12,
      boxShadow: '0 12px 40px rgba(15,23,42,0.12)', padding: 8, maxHeight: 360, overflow: 'auto',
    }}>
      {Object.entries(grouped).map(([cat, items]) => (
        <div key={cat} style={{ marginBottom: 6 }}>
          <div style={{
            fontSize: 10, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase',
            letterSpacing: '0.08em', padding: '6px 10px 4px',
          }}>
            {t(`header.searchCategories.${cat}`)}
          </div>
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item)}
              style={{
                display: 'block', width: '100%', textAlign: 'left', border: 'none', background: 'transparent',
                padding: '8px 10px', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
                fontSize: 13, color: '#111827',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#F8FAFC'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function AvatarMenu({ user, onLogout, t }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const initials = userInitials(user);
  const displayName = userDisplayName(user);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          width: 36, height: 36, borderRadius: '50%', cursor: 'pointer',
          background: 'linear-gradient(135deg,#1D4ED8,#7C3AED)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: 12, flexShrink: 0,
          border: 'none', padding: 0, fontFamily: 'inherit',
        }}
      >
        {initials}
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '110%', right: 0, zIndex: 50,
          background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12,
          boxShadow: '0 8px 30px rgba(0,0,0,.1)', minWidth: 220, padding: 8,
        }}
        >
          <div style={{ padding: '8px 12px' }}>
            <div style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{displayName}</div>
            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{user?.email}</div>
          </div>
          <div style={{ height: 1, background: '#F1F5F9', margin: '4px 0' }} />
          <button
            type="button"
            onClick={() => { setOpen(false); onLogout(); }}
            style={{
              display: 'block', width: '100%', textAlign: 'left',
              padding: '8px 12px', borderRadius: 8, border: 'none',
              background: 'transparent', color: '#374151',
              fontWeight: 500, fontSize: 13, fontFamily: 'inherit', cursor: 'pointer',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#F8FAFC'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
          >
            {t('header.logout')}
          </button>
        </div>
      )}
    </div>
  );
}

export const AdminHeader = ({ activeView }) => {
  const { t } = useAdminTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchFocused, setSearchFocused] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const { students, courses, audits } = useAdminSearchData();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const metaKey = pageMetaKey(activeView);
  const meta = t(`header.pageMeta.${metaKey}.title`, { defaultValue: '' })
    ? {
      title: t(`header.pageMeta.${metaKey}.title`),
      sub: t(`header.pageMeta.${metaKey}.sub`),
    }
    : {
      title: t('header.pageMeta.default.title'),
      sub: t('header.pageMeta.default.sub'),
    };

  const searchResults = useMemo(() => {
    if (!debouncedQuery) return [];
    const q = debouncedQuery;
    const out = [];

    students
      .filter((s) => {
        const hay = `${s.full_name || ''} ${s.email || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 3)
      .forEach((s) => {
        out.push({
          key: `student-${s.id}`,
          category: 'students',
          label: `${s.full_name || s.email} — ${s.email} — ${s.session_count || 0} ${t('common.sessions')}`,
          path: `${VIEW_PATHS.referentiel}?student=${encodeURIComponent(s.id)}`,
        });
      });

    audits
      .filter((a) => {
        const hay = `${a.id} ${a.name} ${a.class}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 3)
      .forEach((a) => {
        out.push({
          key: `audit-${a.id}`,
          category: 'audits',
          label: `${a.id} — ${a.class} — ${a.statut}`,
          path: VIEW_PATHS.audit,
          auditId: a.id,
        });
      });

    courses
      .filter((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((c) => {
        out.push({
          key: `course-${c.id}`,
          category: 'courses',
          label: c.name,
          path: `${VIEW_PATHS['ai-courses']}?course=${encodeURIComponent(c.id)}`,
        });
      });

    return out;
  }, [debouncedQuery, students, courses, audits, t]);

  const onSearchSelect = useCallback((item) => {
    setQuery('');
    setSearchFocused(false);
    navigate(item.path);
  }, [navigate]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const showDropdown = searchFocused && debouncedQuery.length > 0;

  return (
    <div style={{
      height: 72, background: '#FFFFFF',
      borderBottom: '1px solid #E5E7EB',
      display: 'flex', alignItems: 'center',
      padding: '0 28px', gap: 16, flexShrink: 0,
    }}>
      <div style={{ minWidth: 240 }}>
        <div style={{ fontWeight: 700, fontSize: 18, color: '#111827', letterSpacing: '-0.01em', lineHeight: 1 }}>{meta.title}</div>
        <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>{meta.sub}</div>
      </div>

      <div style={{ position: 'relative', flex: 1, maxWidth: 420 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: '#F8FAFC', border: `1px solid ${searchFocused ? '#93C5FD' : '#E5E7EB'}`,
          borderRadius: 12, padding: '0 14px', height: 40,
          transition: 'border-color 200ms',
        }}>
          <AdminIcon name="search" size={15} color="#9CA3AF" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
            placeholder={t('header.searchPlaceholder')}
            style={{
              flex: 1, border: 'none', outline: 'none', background: 'transparent',
              fontSize: 13, color: '#111827', fontFamily: 'inherit',
            }}
          />
        </div>
        {showDropdown && (
          <SearchDropdown
            results={searchResults}
            onSelect={onSearchSelect}
            onClose={() => setSearchFocused(false)}
            t={t}
          />
        )}
      </div>

      <div style={{ flex: 1 }} />

      <AdminDemoModeToggle compact />
      <AdminLanguageSwitcher compact />

      <button type="button" style={{
        position: 'relative', width: 38, height: 38, borderRadius: 10,
        background: '#F8FAFC', border: '1px solid #E5E7EB',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer',
      }}>
        <AdminIcon name="bell" size={17} color="#6B7280" />
        <span style={{
          position: 'absolute', top: 7, right: 7, width: 7, height: 7,
          borderRadius: '50%', background: '#DC2626',
          border: '1.5px solid #fff',
        }} />
      </button>

      <AvatarMenu user={user} onLogout={handleLogout} t={t} />
    </div>
  );
};
