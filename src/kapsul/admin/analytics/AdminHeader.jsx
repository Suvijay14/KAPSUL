import { useState } from 'react';
import { AdminIcon } from './adminPrimitives.jsx';
import { AdminLanguageSwitcher } from '../i18n/AdminLanguageSwitcher.jsx';
import { ADMIN_PERIOD_KEYS, ALL_CLASSES_KEY } from '../i18n/constants.js';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

function FilterSelect({ selectedKey, onChange, options, icon, labelFor }) {
  const [open, setOpen] = useState(false);
  const displayValue = labelFor(selectedKey);
  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          background: '#fff', border: '1px solid #E5E7EB',
          padding: '7px 12px', borderRadius: 10,
          fontWeight: 500, fontSize: 12.5, color: '#374151',
          fontFamily: 'inherit', cursor: 'pointer', height: 38,
          whiteSpace: 'nowrap',
        }}
      >
        <AdminIcon name={icon} size={13} color="#9CA3AF" />
        {displayValue}
        <AdminIcon name="chevron-down" size={13} color="#9CA3AF" />
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '110%', right: 0, zIndex: 50,
          background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12,
          boxShadow: '0 8px 30px rgba(0,0,0,.1)', minWidth: 180, padding: 4,
        }}
        >
          {options.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => { onChange(o); setOpen(false); }}
              style={{
                display: 'block', width: '100%', textAlign: 'left',
                padding: '8px 12px', borderRadius: 8, border: 'none',
                background: o === selectedKey ? '#EFF6FF' : 'transparent',
                color: o === selectedKey ? '#1D4ED8' : '#374151',
                fontWeight: o === selectedKey ? 600 : 400, fontSize: 13,
                fontFamily: 'inherit', cursor: 'pointer',
              }}
            >
              {labelFor(o)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminHeader({
  activeView,
  period = 'week',
  setPeriod,
  selectedClass = ALL_CLASSES_KEY,
  setSelectedClass,
  classOptions = [ALL_CLASSES_KEY],
}) {
  const [searchFocused, setSearchFocused] = useState(false);
  const { t } = useAdminTranslation();

  const pageTitle = t(`header.pageMeta.${activeView}.title`, { defaultValue: '' });
  const pageSub = t(`header.pageMeta.${activeView}.sub`, { defaultValue: '' });
  const meta = pageTitle
    ? { title: pageTitle, sub: pageSub }
    : { title: t('header.pageMeta.default.title'), sub: t('header.pageMeta.default.sub') };

  return (
    <div style={{
      height: 72, background: '#FFFFFF',
      borderBottom: '1px solid #E5E7EB',
      display: 'flex', alignItems: 'center',
      padding: '0 28px', gap: 16, flexShrink: 0,
    }}
    >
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
      }}
      >
        <AdminIcon name="search" size={15} color="#9CA3AF" />
        <input
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          placeholder={t('header.searchPlaceholder')}
          style={{
            flex: 1, border: 'none', outline: 'none', background: 'transparent',
            fontSize: 13, color: '#111827', fontFamily: 'inherit',
          }}
        />
      </div>

      <div style={{ flex: 1 }} />

      <AdminLanguageSwitcher compact />

      {setPeriod && (
        <FilterSelect
          selectedKey={period}
          onChange={setPeriod}
          options={ADMIN_PERIOD_KEYS}
          icon="calendar"
          labelFor={(key) => t(`header.period.${key}`)}
        />
      )}
      {setSelectedClass && classOptions.length > 0 && (
        <FilterSelect
          selectedKey={selectedClass}
          onChange={setSelectedClass}
          options={classOptions}
          icon="graduation-cap"
          labelFor={(c) => (c === ALL_CLASSES_KEY ? t('header.allClasses') : c)}
        />
      )}
    </div>
  );
}
