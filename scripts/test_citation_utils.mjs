/**
 * Lightweight smoke for citation rewrite (no React).
 * Run: node scripts/test_citation_utils.mjs
 */
import {
  CITATION_TAG_RE,
  citePlaceholder,
  findSourceForCitation,
  isCitationHref,
  rewriteCitationTagsToLinks,
  sourceDisplayTitle,
  splitTextWithCitations,
} from '../src/kapsul/chat-mvp/citationUtils.js';

const sources = [
  { doc: 'Finance_ch3.pdf', title: 'Finance Internationale — Ch3', chunk: 2, text: 'snippet' },
  { doc: 'Macro.pdf', title: 'Macroéconomie', chunk: 0, text: 'other' },
];

const raw = 'Le risque de change [doc=Finance_ch3.pdf chunk=2] est important.';
const rewritten = rewriteCitationTagsToLinks(raw, sources);
console.log('raw:', raw);
console.log('rewritten:', rewritten);
if (rewritten !== `Le risque de change ${citePlaceholder(0)} est important.`) {
  console.error('FAIL: expected placeholder rewrite');
  process.exit(1);
}

const spaced = 'PPP [doc=International Finance TD4 - PPP (3).pptx chunk=0,1] fin.';
const spacedSources = [
  { doc: 'International Finance TD4 - PPP (3).pptx', title: 'International Finance TD4   PPP (3)', chunk: 0 },
];
const spacedOut = rewriteCitationTagsToLinks(spaced, spacedSources);
console.log('spacedOut:', spacedOut);
if (!spacedOut.includes(citePlaceholder(0))) {
  console.error('FAIL: spaced filename rewrite');
  process.exit(1);
}

// Unmatched → strip, never "?"
const unmatched = rewriteCitationTagsToLinks('x [doc=Missing.pdf chunk=9] y', sources);
console.log('unmatched:', unmatched);
if (unmatched.includes('?') || unmatched.includes('[doc=')) {
  console.error('FAIL: unmatched should strip, not show ?');
  process.exit(1);
}
if (unmatched.replace(/\s+/g, ' ').trim() !== 'x y') {
  console.error('FAIL: unmatched strip left junk:', unmatched);
  process.exit(1);
}

// BoP-style soft match (display name / missing extension)
const bopSources = [
  {
    doc: 'Balance of Payments - Domestic Imbalances.pptx',
    title: 'Domestic Imbalances & BoP',
    chunk: 1,
    text: 'CA deficit = FA surplus',
  },
];
const bopRaw = 'Competitiveness Problem [doc=Domestic Imbalances & BoP chunk=1]. CA deficit [doc=Balance of Payments - Domestic Imbalances.pptx chunk=1].';
const bopOut = rewriteCitationTagsToLinks(bopRaw, bopSources);
console.log('bopOut:', bopOut);
if (bopOut.includes('?')) {
  console.error('FAIL: BoP rewrite has ?');
  process.exit(1);
}
if ((bopOut.match(/｢CITE:0｣/g) || []).length < 2) {
  console.error('FAIL: BoP soft-match should resolve both cites');
  process.exit(1);
}

// Placeholder split yields indices
const nodes = splitTextWithCitations(
  bopOut,
  () => null,
  bopSources,
  (idx) => `NODE-${idx}`,
);
console.log('split nodes:', nodes);
if (!Array.isArray(nodes) || !nodes.includes('NODE-0')) {
  console.error('FAIL: placeholder split');
  process.exit(1);
}

if (!isCitationHref('kapsul-cite://foo/0') || !isCitationHref('#kapsul-cite-1')) {
  console.error('FAIL: isCitationHref');
  process.exit(1);
}
if (isCitationHref('https://example.com')) {
  console.error('FAIL: external link flagged as cite');
  process.exit(1);
}

const found = findSourceForCitation(sources, 'Finance_ch3.pdf', 2);
if (sourceDisplayTitle(found, 0) !== 'Finance Internationale — Ch3') {
  console.error('FAIL: title');
  process.exit(1);
}

const tagMatch = raw.match(new RegExp(CITATION_TAG_RE.source));
if (!tagMatch || tagMatch[0] !== '[doc=Finance_ch3.pdf chunk=2]') {
  console.error('FAIL: tag format', tagMatch);
  process.exit(1);
}

console.log('PASS');
