import { PrimaryBtn } from './adminPrimitives.jsx';

export function OverviewStub({ onGoPedagogie }) {
  return (
    <div style={{
      maxWidth: 560, margin: '48px auto', textAlign: 'center',
      padding: '40px 32px', background: '#fff',
      border: '1px solid #E5E7EB', borderRadius: 20,
      boxShadow: '0 2px 8px rgba(15,23,42,.05)',
    }}
    >
      <div style={{
        width: 56, height: 56, borderRadius: 16, margin: '0 auto 20px',
        background: 'linear-gradient(135deg,#EFF6FF,#ECFEFF)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 24,
      }}
      >
        📊
      </div>
      <h2 style={{ margin: '0 0 10px', fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>
        Tableau de bord en construction
      </h2>
      <p style={{ margin: '0 0 24px', fontSize: 14, color: '#6B7280', lineHeight: 1.6 }}>
        Les indicateurs agrégés de pilotage seront disponibles ici dès que les moteurs analytics
        auront collecté suffisamment d&apos;observations comparables.
      </p>
      <PrimaryBtn icon="target" onClick={onGoPedagogie}>
        Ouvrir le tableau pédagogique
      </PrimaryBtn>
    </div>
  );
}
