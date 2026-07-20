import { useEffect } from 'react';
import { KapsulIcons as Icons } from './icons.jsx';

export const GRADIENT_ENERGY = 'linear-gradient(90deg, #2563eb 0%, #06b6d4 50%, #f97316 100%)';

export function KMark({ size = 32, v = 'v1' }) {
  return <Icons.K size={size} v={v} />;
}

export function Wordmark({ k, isV2, size = 36 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <KMark size={size} v={isV2 ? 'v2' : 'v1'} />
      <span style={{
        fontWeight: 900, fontSize: size * 0.65, letterSpacing: '-0.03em',
        color: k.text, fontFamily: k.fontUI,
      }}>Kapsul</span>
    </div>
  );
}

const PILL_TONES_V1 = {
  slate: { bg: '#f1f5f9', fg: '#334155', dot: '#94a3b8' },
  blue: { bg: '#eff6ff', fg: '#2563eb', dot: '#3b82f6' },
  green: { bg: '#ecfdf5', fg: '#059669', dot: '#10b981' },
  orange: { bg: '#fff7ed', fg: '#ea580c', dot: '#f97316' },
  red: { bg: '#fef2f2', fg: '#dc2626', dot: '#ef4444' },
  purple: { bg: '#faf5ff', fg: '#9333ea', dot: '#a855f7' },
};

const PILL_TONES_V2 = {
  slate: { bg: 'rgba(136,136,170,0.12)', fg: '#8888AA', dot: '#5C5C7A' },
  blue: { bg: 'rgba(37,99,235,0.15)', fg: '#60A5FA', dot: '#3B82F6' },
  green: { bg: 'rgba(16,185,129,0.12)', fg: '#34D399', dot: '#10B981' },
  orange: { bg: 'rgba(249,115,22,0.12)', fg: '#FB923C', dot: '#F97316' },
  red: { bg: 'rgba(239,68,68,0.12)', fg: '#F87171', dot: '#EF4444' },
  purple: { bg: 'rgba(124,58,237,0.15)', fg: '#A78BFA', dot: '#7C3AED' },
};

export function Pill({ children, tone = 'slate', dot = false, k, isV2 }) {
  const t = (isV2 ? PILL_TONES_V2 : PILL_TONES_V1)[tone] || (isV2 ? PILL_TONES_V2 : PILL_TONES_V1).slate;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      background: t.bg, color: t.fg, padding: '4px 10px',
      borderRadius: 9999, fontSize: 11, fontWeight: 700, letterSpacing: '0.04em',
    }}>
      {dot && <span style={{ width: 6, height: 6, borderRadius: '50%', background: t.dot }} />}
      {children}
    </span>
  );
}

export function Button({
  children, variant = 'primary', size = 'md', icon: IconComp, onClick,
  type = 'button', style = {}, k, isV2, disabled,
}) {
  const sizes = {
    sm: { pad: '6px 12px', fs: 13, br: isV2 ? 4 : 8 },
    md: { pad: '10px 18px', fs: 14, br: isV2 ? 4 : 12 },
    lg: { pad: '12px 22px', fs: 15, br: isV2 ? 4 : 12 },
  };
  const variants = isV2 ? {
    primary: { bg: k.primary, fg: '#fff', bd: 'transparent', sh: 'none' },
    secondary: { bg: k.surfaceAlt, fg: k.text, bd: k.border, sh: 'none' },
    ghost: { bg: 'transparent', fg: k.textMuted, bd: 'transparent', sh: 'none' },
    danger: { bg: 'rgba(239,68,68,0.12)', fg: '#F87171', bd: 'transparent', sh: 'none' },
    accent: { bg: '#f97316', fg: '#fff', bd: 'transparent', sh: 'none' },
    dark: { bg: k.text, fg: k.bg, bd: 'transparent', sh: 'none' },
  } : {
    primary: { bg: '#2563eb', fg: '#fff', bd: 'transparent', sh: '0 8px 16px -4px rgba(37,99,235,0.3)' },
    secondary: { bg: '#fff', fg: '#334155', bd: '#e2e8f0', sh: 'none' },
    ghost: { bg: 'transparent', fg: '#475569', bd: 'transparent', sh: 'none' },
    danger: { bg: '#fef2f2', fg: '#dc2626', bd: 'transparent', sh: 'none' },
    accent: { bg: '#f97316', fg: '#fff', bd: 'transparent', sh: '0 4px 12px -2px rgba(249,115,22,0.3)' },
    dark: { bg: '#0f172a', fg: '#fff', bd: 'transparent', sh: '0 8px 20px -4px rgba(15,23,42,0.25)' },
  };
  const s = sizes[size];
  const v = variants[variant] || variants.primary;
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 8,
        background: disabled ? k.border : v.bg, color: disabled ? k.textFaint : v.fg,
        border: `1px solid ${v.bd}`, padding: s.pad, borderRadius: s.br,
        fontSize: s.fs, fontWeight: 600, fontFamily: 'inherit',
        cursor: disabled ? 'not-allowed' : 'pointer', boxShadow: v.sh,
        transition: 'all 200ms ease', opacity: disabled ? 0.6 : 1, ...style,
      }}
    >
      {IconComp && <IconComp size={16} />}
      {children}
    </button>
  );
}

export function Card({ children, style = {}, k, isV2, padding = 24 }) {
  return (
    <div style={{
      background: isV2 ? k.surface : '#fff',
      border: `1px solid ${isV2 ? k.border : '#f1f5f9'}`,
      borderRadius: isV2 ? k.radius.card : 16,
      padding, boxShadow: isV2 ? 'none' : 'var(--kp-shadow-sm)',
      ...style,
    }}>{children}</div>
  );
}

export function IconBtn({ icon: IconComp, onClick, title, active = false, k, isV2 }) {
  return (
    <button type="button" onClick={onClick} title={title} style={{
      width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      background: active ? (isV2 ? k.sidebarActive : '#eff6ff') : 'transparent',
      color: active ? k.primary : k.textMuted,
      border: 'none', borderRadius: isV2 ? 4 : 8, cursor: 'pointer', transition: 'all 200ms',
    }}>
      {IconComp && <IconComp size={18} />}
    </button>
  );
}

export function Badge({ children, tone = 'default', k, isV2 }) {
  const tones = isV2 ? {
    default: { bg: 'rgba(136,136,170,0.1)', fg: k.textMuted },
    primary: { bg: k.primarySoft, fg: k.primary },
    success: { bg: 'rgba(16,185,129,0.1)', fg: '#34D399' },
  } : {
    default: { bg: '#F1F5F9', fg: k.text },
    primary: { bg: '#EFF6FF', fg: k.primary },
    success: { bg: '#DCFCE7', fg: '#15803D' },
  };
  const t = tones[tone] || tones.default;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600,
      background: t.bg, color: t.fg,
    }}>{children}</span>
  );
}

export function SegmentedControl({ options, value, onChange, k, isV2 }) {
  return (
    <div style={{
      display: 'flex', background: isV2 ? k.surfaceAlt : '#f1f5f9',
      borderRadius: isV2 ? 4 : 12, padding: 3,
    }}>
      {options.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          style={{
            flex: 1, background: value === id ? (isV2 ? k.surface : '#fff') : 'transparent',
            color: value === id ? k.text : k.textMuted,
            border: 'none', padding: '8px 0', borderRadius: isV2 ? 3 : 9,
            fontWeight: 600, fontSize: 13, fontFamily: 'inherit', cursor: 'pointer',
            boxShadow: value === id && !isV2 ? '0 1px 2px rgba(15,23,42,.04)' : 'none',
          }}
        >{label}</button>
      ))}
    </div>
  );
}

export function ScoreRing({ pct, size = 120, k, isV2, emptyLabel }) {
  const r = 44;
  const circ = 2 * Math.PI * r;
  const hasPct = pct != null && Number.isFinite(pct);
  const offset = hasPct ? circ * (1 - pct / 100) : circ;
  const gradId = `ringGrad-${Math.random().toString(36).slice(2, 7)}`;
  const centerText = hasPct ? `${pct}%` : (emptyLabel || '—');
  const centerSize = hasPct ? 20 : (emptyLabel?.length > 6 ? 9 : 16);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isV2 ? k.primary : '#2563eb'} />
          <stop offset="50%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r={r} fill="none" stroke={isV2 ? k.border : '#f1f5f9'} strokeWidth="8" />
      {hasPct && (
        <circle
          cx="50" cy="50" r={r} fill="none" stroke={`url(#${gradId})`} strokeWidth="8"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round" transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 800ms cubic-bezier(.4,0,.2,1)' }}
        />
      )}
      <text x="50" y={hasPct ? 46 : 50} textAnchor="middle" fill={hasPct ? k.text : k.textFaint} fontSize={centerSize} fontWeight="900" fontFamily={k.fontUI} letterSpacing={hasPct ? -1 : 0}>{centerText}</text>
      {hasPct && (
        <text x="50" y="61" textAnchor="middle" fill={k.textFaint} fontSize="9" fontWeight="600" fontFamily={k.fontUI} letterSpacing="1">MAÎTRISE</text>
      )}
    </svg>
  );
}

export function ProgressBar({ pct, height = 8, color }) {
  const fill = color || (pct >= 60 ? 'linear-gradient(90deg,#2563eb,#06b6d4)' : pct >= 40 ? '#f97316' : '#dc2626');
  return (
    <div style={{ height, borderRadius: height / 2, background: '#f1f5f9', overflow: 'hidden', flex: 1 }}>
      <div style={{
        width: `${Math.min(100, pct)}%`, height: '100%', background: fill,
        borderRadius: height / 2, transition: 'width 600ms ease',
      }} />
    </div>
  );
}

export function HeatmapCell({ value, max = 1, k, isV2 }) {
  const intensity = max > 0 ? value / max : 0;
  const bg = isV2
    ? `rgba(124,58,237,${0.08 + intensity * 0.5})`
    : `rgba(37,99,235,${0.06 + intensity * 0.45})`;
  return (
    <div style={{
      width: '100%', aspectRatio: '1', borderRadius: 4, background: bg,
      border: `1px solid ${k.border}`,
    }} title={String(value)} />
  );
}

export function EmptyState({ icon, title, description, action, actionLabel, k, isV2 }) {
  return (
    <Card k={k} isV2={isV2} style={{ textAlign: 'center', padding: '32px 24px' }}>
      {icon && <div style={{ fontSize: 32, marginBottom: 12 }}>{icon}</div>}
      <div style={{ fontSize: 16, fontWeight: 700, color: k.text, marginBottom: 6 }}>{title}</div>
      {description && <div style={{ fontSize: 13, color: k.textMuted, marginBottom: 16, lineHeight: 1.5 }}>{description}</div>}
      {action && (
        <Button variant="primary" onClick={action} k={k} isV2={isV2}>{actionLabel}</Button>
      )}
    </Card>
  );
}

export function masteryTheme(pct) {
  if (pct >= 80) return { fg: '#059669', bg: '#ecfdf5', bd: '#a7f3d0', label: 'Maîtrisé', tone: 'green' };
  if (pct >= 60) return { fg: '#2563eb', bg: '#eff6ff', bd: '#bfdbfe', label: 'Bonne base', tone: 'blue' };
  if (pct >= 40) return { fg: '#ea580c', bg: '#fff7ed', bd: '#fed7aa', label: 'À consolider', tone: 'orange' };
  return { fg: '#dc2626', bg: '#fef2f2', bd: '#fecaca', label: 'Urgent', tone: 'red' };
}

export function SparkLine({ data, color = '#2563eb' }) {
  const max = Math.max(...data);
  const min = Math.min(...data);
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * 100;
    const y = 28 - ((v - min) / (max - min || 1)) * 24;
    return `${x},${y}`;
  }).join(' ');
  return (
    <svg width="80" height="32" viewBox="0 0 100 32" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MiniRing({ pct, size = 48, color = '#2563eb' }) {
  const r = 18;
  const circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <circle cx="24" cy="24" r={r} fill="none" stroke="#f1f5f9" strokeWidth="6" />
      <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="6"
        strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)}
        strokeLinecap="round" transform="rotate(-90 24 24)" />
      <text x="24" y="28" textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="800" fontFamily="Inter,sans-serif">{pct}%</text>
    </svg>
  );
}

export function SectionHeader({ icon: IconComp, title, badge, right, k, isV2, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
      {IconComp && <IconComp size={18} style={{ color: k.primary }} />}
      <span style={{ fontWeight: 700, fontSize: 16, color: k.text, letterSpacing: '-0.01em' }}>{title}</span>
      {badge && <Pill tone="blue" k={k} isV2={isV2}>{badge}</Pill>}
      {children}
      {right && <div style={{ marginLeft: 'auto' }}>{right}</div>}
    </div>
  );
}

export function NotifCard({ type, text, actionLabel, onAction, k, isV2 }) {
  const themes = {
    reminder: { bd: '#2563eb', bg: isV2 ? k.surfaceAlt : '#eff6ff', ic: '#2563eb', icon: Icons.Bell },
    error: { bd: '#ea580c', bg: isV2 ? k.surfaceAlt : '#fff7ed', ic: '#ea580c', icon: Icons.Check },
    exam: { bd: '#9333ea', bg: isV2 ? k.surfaceAlt : '#faf5ff', ic: '#9333ea', icon: Icons.Calendar },
    progress: { bd: '#059669', bg: isV2 ? k.surfaceAlt : '#ecfdf5', ic: '#059669', icon: Icons.Pulse },
  };
  const t = themes[type] || themes.reminder;
  const IconC = t.icon;
  return (
    <div style={{
      display: 'flex', gap: 12, padding: '12px 14px', borderRadius: 12,
      background: t.bg, borderLeft: `3px solid ${t.bd}`,
    }}>
      <div style={{
        width: 30, height: 30, borderRadius: 8, background: isV2 ? k.surface : '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        <IconC size={15} style={{ color: t.ic }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, color: k.text, lineHeight: 1.5, marginBottom: actionLabel ? 8 : 0 }}>{text}</div>
        {actionLabel && (
          <button type="button" onClick={onAction} style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, background: isV2 ? k.surface : '#fff',
            border: `1px solid ${t.bd}33`, color: t.bd, padding: '5px 10px', borderRadius: 7,
            fontSize: 12, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
          }}>
            <Icons.Arrow size={12} />{actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function Toast({ message, onDone, k }) {
  useEffect(() => {
    const id = setTimeout(onDone, 2600);
    return () => clearTimeout(id);
  }, [onDone]);
  return (
    <div style={{
      position: 'fixed', bottom: 32, left: '50%', transform: 'translateX(-50%)',
      background: '#111827', color: '#fff', padding: '10px 18px', borderRadius: 9999,
      fontSize: 13, fontWeight: 600, zIndex: 1000, boxShadow: '0 8px 24px rgba(0,0,0,.18)',
    }}>{message}</div>
  );
}

const COG_LEVELS = [
  { id: 'low', labelFr: 'Priorité basse', labelEn: 'Low priority', color: '#059669' },
  { id: 'moderate', labelFr: 'Modérée', labelEn: 'Moderate', color: '#06b6d4' },
  { id: 'high', labelFr: 'Élevée', labelEn: 'High', color: '#ea580c' },
  { id: 'overload', labelFr: 'Surcharge', labelEn: 'Overload', color: '#dc2626' },
];

const ZPD_STATES = [
  { id: 'easy', labelFr: 'Facile', labelEn: 'Easy', color: '#6b7280', bg: '#f9fafb' },
  { id: 'optimal', labelFr: 'Optimal', labelEn: 'Optimal', color: '#06b6d4', bg: '#ecfeff' },
  { id: 'hard', labelFr: 'Difficile', labelEn: 'Hard', color: '#ea580c', bg: '#fff7ed' },
];

export function CognitiveLoadMeter({ level = 'moderate', k, isV2, fr = true }) {
  const idx = Math.max(0, COG_LEVELS.findIndex((l) => l.id === level));
  const current = COG_LEVELS[idx] || COG_LEVELS[1];
  const title = fr ? 'Charge cognitive' : 'Cognitive load';
  const label = fr ? current.labelFr : current.labelEn;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 120 }}>
      <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#94a3b8' }}>
        {title}
      </div>
      <div style={{ display: 'flex', gap: 3 }}>
        {COG_LEVELS.map((l, i) => (
          <div
            key={l.id}
            style={{
              height: 5, flex: 1, borderRadius: 3,
              background: i <= idx ? l.color : '#f1f5f9',
              transition: 'background 400ms',
            }}
          />
        ))}
      </div>
      <div style={{ fontSize: 11, fontWeight: 600, color: current.color }}>{label}</div>
    </div>
  );
}

export function ZPDStatus({ state = 'optimal', k, fr = true }) {
  const title = fr ? 'Zone ZPD' : 'ZPD zone';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 140 }}>
      <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#94a3b8' }}>
        {title}
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        {ZPD_STATES.map((z) => {
          const active = z.id === state;
          const label = fr ? z.labelFr : z.labelEn;
          return (
            <div
              key={z.id}
              style={{
                flex: 1, padding: '5px 6px', borderRadius: 8, textAlign: 'center',
                background: active ? z.bg : '#f8fafc',
                border: `1px solid ${active ? z.color + '50' : '#f1f5f9'}`,
                fontSize: 10,
                fontWeight: active ? 700 : 500,
                color: active ? z.color : '#94a3b8',
                transition: 'all 300ms',
                lineHeight: 1.25,
              }}
            >
              {label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
