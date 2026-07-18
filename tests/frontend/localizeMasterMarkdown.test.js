import { describe, it, expect } from 'vitest';
import { localizeMasterMarkdown } from '../../src/kapsul/i18n/legacy.js';

const SAMPLE = `# Référence Maître — Mondialisation

## Résumé Exécutif
Contenu en français.

## Concepts Clés

| CONCEPT | DÉFINITION |
| --- | --- |
| PPP | Parité de pouvoir d'achat |
`;

describe('localizeMasterMarkdown', () => {
  it('returns French source unchanged when lang is fr', () => {
    expect(localizeMasterMarkdown(SAMPLE, 'fr')).toBe(SAMPLE);
  });

  it('localizes section headings and table headers for English UI', () => {
    const out = localizeMasterMarkdown(SAMPLE, 'en');
    expect(out).toContain('# Master Reference — Mondialisation');
    expect(out).toContain('## Executive Summary');
    expect(out).toContain('## Key Concepts');
    expect(out).toContain('| CONCEPT | DEFINITION |');
    expect(out).toContain('Contenu en français.');
  });

  it('derives English headings from French source on each call (toggle-safe)', () => {
    const first = localizeMasterMarkdown(SAMPLE, 'en');
    const second = localizeMasterMarkdown(SAMPLE, 'en');
    expect(first).toBe(second);
    expect(localizeMasterMarkdown(SAMPLE, 'fr')).toBe(SAMPLE);
  });
});
