/** Client-side mirror of diagram_validation.DIAGRAM_WORTHY_KEYWORDS */
const DIAGRAM_WORTHY_KEYWORDS = [
  'schéma', 'schema', 'diagramme', 'diagram', 'figure', 'flux',
  'processus', 'process', 'étapes', 'etapes', 'steps', 'structure',
  'comparaison', 'comparison', 'hiérarchie', 'hierarchy', 'cycle',
  'pipeline', 'workflow', 'séquence', 'sequence', 'cartographie',
  'organigramme', 'timeline', 'chronologie', 'visualiser', 'visualize',
  'illustrer', 'illustrate',
];

export function isDiagramWorthySuggestion(suggestion) {
  if (suggestion?.diagram_worthy === true) return true;
  if (suggestion?.diagram_worthy === false) return false;
  const text = (suggestion?.text || '').toLowerCase();
  return DIAGRAM_WORTHY_KEYWORDS.some((kw) => text.includes(kw));
}

export function blockContentToDiagram(content = {}) {
  return {
    id: content.id,
    title: content.title || 'Diagramme',
    explanation: content.explanation || '',
    diagramType: content.diagramType || 'flowchart',
    mermaidSrc: content.mermaidSrc || '',
    svgData: content.svgData || '',
    persisted: content.persisted !== false,
  };
}
