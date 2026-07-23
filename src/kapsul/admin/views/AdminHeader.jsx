import React, { useState } from 'react';
import { AdminIcon } from '../design/primitives.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';
import { AdminLanguageSwitcher } from '../i18n/AdminLanguageSwitcher.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

const PERIOD_OPTIONS = [
  { value: 'week', labelKey: 'week' },
  { value: 'month', labelKey: 'month' },
  { value: 'semester', labelKey: 'semester' },
];

const CLASS_OPTIONS = ['all', 'L2 Cognitif', 'L3 Neuro', 'M1 Méthodo'];

function userInitials(user) {
  const name = user?.name || user?.email || '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return 'AD';
}

function pageMetaKey(activeView) {
  if (activeView === 'export-center') return 'export-center';
  if (activeView === 'ai-activity') return 'ai-activity';
  if (activeView === 'ai-courses') return 'ai-courses';
  if (activeView === 'ai-control') return 'ai-control';
  return activeView;
}

export const AdminHeader = ({ activeView, period, setPeriod, selectedClass, setSelectedClass }) => {
  const { t } = useAdminTranslation();
  const { user } = useAuth();
  const initials = userInitials(user);
  const [searchFocused, setSearchFocused] = useState(false);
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

  const periodLabel = PERIOD_OPTIONS.find(o => o.value === period);
  const classLabel = selectedClass === 'all' ? t('header.allClasses') : selectedClass;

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

      <div style={{
        flex: 1, maxWidth: 420,
        display: 'flex', alignItems: 'center', gap: 8,
        background: '#F8FAFC', border: `1px solid ${searchFocused ? '#93C5FD' : '#E5E7EB'}`,
        borderRadius: 12, padding: '0 14px', height: 40,
        transition: 'border-color 200ms',
      }}>
        <AdminIcon name="search" size={15} color="#9CA3AF" />
        <input
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          placeholder={t('header.searchPlaceholder')}
          style={{
            flex: 1, border: 'none', outline: 'none', background: 'transparent',
            fontSize: 13, color: '#111827', fontFamily: 'inherit',
          }} />
      </div>

      <div style={{ flex: 1 }} />

      <FilterSelect
        value={periodLabel ? t(`header.period.${periodLabel.labelKey}`) : period}
        onChange={(label) => {
          const opt = PERIOD_OPTIONS.find(o => t(`header.period.${o.labelKey}`) === label);
          if (opt) setPeriod(opt.value);
        }}
        options={PERIOD_OPTIONS.map(o => t(`header.period.${o.labelKey}`))}
        icon="calendar"
      />
      <FilterSelect
        value={classLabel}
        onChange={(label) => {
          setSelectedClass(label === t('header.allClasses') ? 'all' : label);
        }}
        options={CLASS_OPTIONS.map(c => (c === 'all' ? t('header.allClasses') : c))}
        icon="graduation-cap"
      />

      <AdminLanguageSwitcher compact />

      <button style={{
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

      <div style={{
        width: 36, height: 36, borderRadius: '50%', cursor: 'pointer',
        background: 'linear-gradient(135deg,#1D4ED8,#7C3AED)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontWeight: 700, fontSize: 12, flexShrink: 0,
      }}>{initials}</div>
    </div>
  );
};

function FilterSelect({ value, onChange, options, icon }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <button onClick={() => setOpen(!open)} style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        background: '#fff', border: '1px solid #E5E7EB',
        padding: '7px 12px', borderRadius: 10,
        fontWeight: 500, fontSize: 12.5, color: '#374151',
        fontFamily: 'inherit', cursor: 'pointer', height: 38,
        whiteSpace: 'nowrap',
      }}>
        <AdminIcon name={icon} size={13} color="#9CA3AF" />
        {value}
        <AdminIcon name="chevron-down" size={13} color="#9CA3AF" />
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '110%', right: 0, zIndex: 50,
          background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12,
          boxShadow: '0 8px 30px rgba(0,0,0,.1)', minWidth: 180, padding: 4,
        }}>
          {options.map(o => (
            <button key={o} onClick={() => { onChange(o); setOpen(false); }} style={{
              display: 'block', width: '100%', textAlign: 'left',
              padding: '8px 12px', borderRadius: 8, border: 'none',
              background: o === value ? '#EFF6FF' : 'transparent',
              color: o === value ? '#1D4ED8' : '#374151',
              fontWeight: o === value ? 600 : 400, fontSize: 13,
              fontFamily: 'inherit', cursor: 'pointer',
            }}>{o}</button>
          ))}
        </div>
      )}
    </div>
  );
}
