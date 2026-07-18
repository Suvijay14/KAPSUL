import { useCallback, useEffect, useState } from 'react';
import { useKapsul } from '../shell.jsx';
import { renderMermaidSvg } from './mermaidConfig.js';

export function DiagramModal({
  isOpen,
  onClose,
  sessionId,
  suggestionText = '',
  sourceText = '',
  generateDiagram,
  onInsert,
}) {
  const { t } = useKapsul();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [renderWarning, setRenderWarning] = useState(null);
  const [diagram, setDiagram] = useState(null);
  const [svgHtml, setSvgHtml] = useState('');

  const canInsert = Boolean(diagram && svgHtml && !loading);

  const loadDiagram = useCallback(async () => {
    if (!sessionId || !generateDiagram) return;
    setLoading(true);
    setError(null);
    setRenderWarning(null);
    setDiagram(null);
    setSvgHtml('');
    try {
      const result = await generateDiagram(sessionId, sourceText, suggestionText);
      setDiagram(result);

      const mermaidSrc = result?.mermaidSrc || '';
      if (!mermaidSrc.trim()) {
        setError(t.diagramEmptySource);
        return;
      }

      const { svg, usedFallback, error: renderErr } = await renderMermaidSvg(mermaidSrc);
      if (!svg) {
        setError(t.diagramRenderFailed);
        return;
      }

      setSvgHtml(svg);
      if (usedFallback) {
        setRenderWarning(t.diagramFallbackUsed);
      } else if (renderErr) {
        setRenderWarning(t.diagramRenderFailed);
      }
    } catch (e) {
      setError(e?.message || t.diagramGenerateFailed);
    } finally {
      setLoading(false);
    }
  }, [sessionId, sourceText, suggestionText, generateDiagram, t]);

  useEffect(() => {
    if (isOpen) loadDiagram();
  }, [isOpen, loadDiagram]);

  const handleInsert = () => {
    if (!canInsert) return;
    onInsert?.({
      block_type: 'diagram',
      content: {
        title: diagram.title || t.diagramDefaultTitle,
        explanation: diagram.explanation || '',
        diagramType: diagram.diagramType || 'flowchart',
        mermaidSrc: diagram.mermaidSrc || '',
        svgData: svgHtml,
        suggestion: suggestionText,
      },
    });
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(15, 23, 42, 0.45)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: 24,
    }}
    >
      <div style={{
        width: '100%',
        maxWidth: 720,
        maxHeight: '90vh',
        overflow: 'auto',
        background: '#fff',
        borderRadius: 20,
        boxShadow: '0 24px 64px rgba(15, 23, 42, 0.18)',
        border: '1px solid #E5E7EB',
      }}
      >
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 20px',
          borderBottom: '1px solid #F1F5F9',
        }}
        >
          <div>
            <div style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: '#2563EB',
              textTransform: 'uppercase',
              marginBottom: 4,
            }}
            >
              {t.diagramModalBadge}
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#0F172A' }}>
              {diagram?.title || t.diagramGeneratingTitle}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              border: 'none',
              background: '#F8FAFC',
              borderRadius: 8,
              cursor: 'pointer',
              color: '#64748B',
              fontSize: 18,
            }}
          >
            ×
          </button>
        </div>

        <div style={{ padding: '20px' }}>
          {suggestionText && (
            <div style={{
              background: '#EFF6FF',
              border: '1px solid #BFDBFE',
              borderRadius: 12,
              padding: '12px 14px',
              marginBottom: 16,
              fontSize: 13,
              color: '#1E40AF',
              lineHeight: 1.55,
            }}
            >
              <span style={{ fontWeight: 700 }}>{t.diagramSuggestionLabel}</span>
              {suggestionText}
            </div>
          )}

          {loading && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 220,
              color: '#64748B',
              fontSize: 14,
              gap: 10,
            }}
            >
              <span style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#2563EB',
                opacity: 0.7,
              }} />
              {t.diagramLoading}
            </div>
          )}

          {error && !loading && (
            <div style={{
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: 12,
              padding: 14,
              color: '#B91C1C',
              fontSize: 13,
              marginBottom: 16,
            }}
            >
              {error}
            </div>
          )}

          {renderWarning && !loading && svgHtml && (
            <div style={{
              background: '#FFFBEB',
              border: '1px solid #FDE68A',
              borderRadius: 12,
              padding: 12,
              color: '#92400E',
              fontSize: 12,
              marginBottom: 16,
            }}
            >
              {renderWarning}
            </div>
          )}

          {!loading && svgHtml && (
            <div style={{
              border: '1px solid #E5E7EB',
              borderRadius: 14,
              padding: 16,
              background: '#FAFAFA',
              overflow: 'auto',
              marginBottom: 16,
            }}
            >
              <div dangerouslySetInnerHTML={{ __html: svgHtml }} />
            </div>
          )}

          {!loading && !svgHtml && !error && diagram && (
            <div style={{
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: 12,
              padding: 14,
              color: '#B91C1C',
              fontSize: 13,
              marginBottom: 16,
            }}
            >
              {t.diagramEmptyPreview}
            </div>
          )}

          {diagram?.explanation && !loading && svgHtml && (
            <div style={{
              fontSize: 13,
              color: '#6B7280',
              fontStyle: 'italic',
              marginBottom: 16,
              lineHeight: 1.6,
            }}
            >
              {diagram.explanation}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={loadDiagram}
              disabled={loading}
              style={{
                background: '#F8FAFC',
                color: '#374151',
                border: '1px solid #E2E8F0',
                borderRadius: 10,
                padding: '10px 16px',
                fontSize: 13,
                fontWeight: 600,
                cursor: loading ? 'default' : 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {t.diagramRegenerate}
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#fff',
                color: '#64748B',
                border: '1px solid #E2E8F0',
                borderRadius: 10,
                padding: '10px 16px',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {t.diagramCancel}
            </button>
            <button
              type="button"
              onClick={handleInsert}
              disabled={!canInsert}
              style={{
                background: !canInsert ? '#93C5FD' : '#2563EB',
                color: '#fff',
                border: 'none',
                borderRadius: 10,
                padding: '10px 18px',
                fontSize: 13,
                fontWeight: 700,
                cursor: !canInsert ? 'default' : 'pointer',
                fontFamily: 'inherit',
                boxShadow: '0 4px 12px -2px rgba(37,99,235,.35)',
              }}
            >
              {t.diagramInsert}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
