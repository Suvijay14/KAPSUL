/**
 * Lightweight smoke for citation rewrite (no React).
 * Run: node scripts/test_citation_utils.mjs
 */
import {
  CITATION_TAG_RE,
  parseCiteHref,
  rewriteCitationTagsToLinks,
  sourceDisplayTitle,
  findSourceForCitation,
} from '../src/kapsul/chat-mvp/citationUtils.js';

const sources = [
  { doc: 'Finance_ch3.pdf', title: 'Finance Internationale — Ch3', chunk: 2, text: 'snippet' },
  { doc: 'Macro.pdf', title: 'Macroéconomie', chunk: 0, text: 'other' },
];

const raw = 'Le risque de change [doc=Finance_ch3.pdf chunk=2] est important.';
const rewritten = rewriteCitationTagsToLinks(raw, sources);
console.log('raw:', raw);
console.log('rewritten:', rewritten);

const spaced = 'PPP [doc=International Finance TD4 - PPP (3).pptx chunk=0,1] fin.';
const spacedSources = [
  { doc: 'International Finance TD4 - PPP (3).pptx', title: 'International Finance TD4   PPP (3)', chunk: 0 },
];
const spacedOut = rewriteCitationTagsToLinks(spaced, spacedSources);
console.log('spaced:', spaced);
console.log('spacedOut:', spacedOut);
if (!spacedOut.includes('kapsul-cite://International%20Finance%20TD4%20-%20PPP%20(3).pptx/0')) {
  console.error('FAIL: spaced filename rewrite');
  process.exit(1);
}

const hrefMatch = rewritten.match(/\((kapsul-cite:[^)]+)\)/);
if (!hrefMatch) {
  console.error('FAIL: no cite href');
  process.exit(1);
}
const parsed = parseCiteHref(hrefMatch[1]);
console.log('parsed:', parsed);
if (parsed?.docName !== 'Finance_ch3.pdf' || parsed?.chunkIndex !== '2') {
  console.error('FAIL: parse mismatch');
  process.exit(1);
}

const found = findSourceForCitation(sources, parsed.docName, parsed.chunkIndex);
console.log('title:', sourceDisplayTitle(found, 0));
if (sourceDisplayTitle(found, 0) !== 'Finance Internationale — Ch3') {
  console.error('FAIL: title');
  process.exit(1);
}

const tagMatch = raw.match(new RegExp(CITATION_TAG_RE.source));
if (!tagMatch || tagMatch[0] !== '[doc=Finance_ch3.pdf chunk=2]') {
  console.error('FAIL: tag format', tagMatch);
  process.exit(1);
}

// Placeholder fallback only when metadata missing
if (sourceDisplayTitle({}, 3) !== 'Source 4') {
  console.error('FAIL: fallback');
  process.exit(1);
}

console.log('PASS');
