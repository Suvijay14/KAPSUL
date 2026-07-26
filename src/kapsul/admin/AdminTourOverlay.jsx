import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { useAdminTranslation } from './i18n/useAdminTranslation.js';

const TOUR_SEEN_KEY = 'kapsul_admin_tour_seen';

const TOUR_TARGETS = [
  'demo-toggle',
  'kpi-section',
  'measurement-framework',
  'mode-control',
];

const CAL_IN_CSS = `
@keyframes adminTourIn {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: translateY(0); }
}`;

const AdminTourContext = createContext({
  startTour: () => {},
});

export function useAdminTour() {
  return useContext(AdminTourContext);
}

function TourOverlay({ step, onNext, onSkip, onFinish, totalSteps, t }) {
  const [rect, setRect] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0 });
  const targetKey = TOUR_TARGETS[step];
  const isLast = step >= totalSteps - 1;

  const measure = useCallback(() => {
    const el = document.querySelector(`[data-tour="${targetKey}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 8;
    setRect({
      top: r.top - pad,
      left: r.left - pad,
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    });

    const tooltipW = 320;
    const tooltipH = 200;
    let top = r.bottom + 14;
    let left = r.left;
    if (targetKey === 'measurement-framework' || targetKey === 'mode-control') {
      top = r.top;
      left = r.right + 14;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (left + tooltipW > vw - 16) left = vw - tooltipW - 16;
    if (left < 16) left = 16;
    if (top + tooltipH > vh - 16) top = Math.max(16, r.top - tooltipH - 14);
    if (top < 16) top = r.bottom + 14;
    setTooltipPos({ top, left });
  }, [targetKey]);

  useLayoutEffect(() => {
    measure();
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [measure, step]);

  const stepNum = step + 1;
  const title = t(`tour.step${stepNum}.title`);
  const body = t(`tour.step${stepNum}.body`);
  const buttonLabel = isLast ? t('tour.finish') : t('tour.next');

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9000, pointerEvents: 'auto' }}>
      {rect && (
        <div style={{
          position: 'fixed',
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          borderRadius: 10,
          boxShadow: '0 0 0 9999px rgba(15,23,42,0.5)',
          transition: 'top 280ms ease, left 280ms ease, width 280ms ease, height 280ms ease',
          pointerEvents: 'none',
        }}
        />
      )}
      <div style={{
        position: 'fixed',
        top: tooltipPos.top,
        left: tooltipPos.left,
        width: 320,
        background: '#fff',
        borderRadius: 16,
        padding: '18px 20px',
        boxShadow: '0 8px 40px rgba(15,23,42,.14), 0 0 0 1px rgba(15,23,42,.06)',
        animation: 'adminTourIn 180ms cubic-bezier(.4,0,.2,1)',
        zIndex: 9001,
      }}
      >
        <div style={{ fontSize: 11, fontWeight: 700, color: '#2563EB', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>
          {t('tour.stepLabel', { current: stepNum, total: totalSteps })}
        </div>
        <div style={{ fontWeight: 700, fontSize: 16, color: '#111827', marginBottom: 8, letterSpacing: '-0.01em' }}>
          {title}
        </div>
        <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#475569', lineHeight: 1.55 }}>
          {body}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <button
            type="button"
            onClick={onSkip}
            style={{
              background: 'none', border: 'none', padding: 0,
              fontSize: 12, color: '#64748B', cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            {t('tour.skip')}
          </button>
          <button
            type="button"
            onClick={isLast ? onFinish : onNext}
            style={{
              padding: '8px 16px', borderRadius: 10, border: 'none',
              background: '#2563EB', color: '#fff', fontWeight: 600,
              fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            {buttonLabel}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginTop: 14 }}>
          {Array.from({ length: totalSteps }).map((_, i) => (
            <span
              key={i}
              style={{
                width: 7, height: 7, borderRadius: '50%',
                background: i === step ? '#2563EB' : '#E2E8F0',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminTourProvider({ children }) {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const { t } = useAdminTranslation();
  const totalSteps = TOUR_TARGETS.length;

  useEffect(() => {
    if (!document.getElementById('admin-tour-cal-in')) {
      const style = document.createElement('style');
      style.id = 'admin-tour-cal-in';
      style.textContent = CAL_IN_CSS;
      document.head.appendChild(style);
    }
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(TOUR_SEEN_KEY) !== 'true') {
        const timer = setTimeout(() => setActive(true), 600);
        return () => clearTimeout(timer);
      }
    } catch {
      setActive(true);
    }
    return undefined;
  }, []);

  const finishTour = useCallback(() => {
    setActive(false);
    setStep(0);
    try {
      localStorage.setItem(TOUR_SEEN_KEY, 'true');
    } catch {
      /* ignore */
    }
  }, []);

  const startTour = useCallback(() => {
    try {
      localStorage.removeItem(TOUR_SEEN_KEY);
    } catch {
      /* ignore */
    }
    setStep(0);
    setActive(true);
  }, []);

  return (
    <AdminTourContext.Provider value={{ startTour }}>
      {children}
      {active && (
        <TourOverlay
          step={step}
          totalSteps={totalSteps}
          t={t}
          onNext={() => setStep((s) => Math.min(s + 1, totalSteps - 1))}
          onSkip={finishTour}
          onFinish={finishTour}
        />
      )}
    </AdminTourContext.Provider>
  );
}
