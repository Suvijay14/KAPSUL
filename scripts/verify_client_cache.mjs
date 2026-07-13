#!/usr/bin/env node
/** Simulate duplicate hook fetches before/after requestCache. */
import { getCached, invalidateCache } from '../src/kapsul/requestCache.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function simulateRoute(name, endpoints) {
  const counts = Object.fromEntries(endpoints.map((e) => [e, 0]));
  const timings = [];

  await Promise.all(endpoints.map(async (key) => {
    const t0 = performance.now();
    await getCached(key, async () => {
      counts[key] += 1;
      await sleep(50);
      return { key };
    });
    timings.push([key, performance.now() - t0]);
  }));

  const dup = endpoints.length - new Set(endpoints).size;
  const unique = new Set(endpoints).size;
  const fetches = Object.values(counts).reduce((a, b) => a + b, 0);
  return { name, endpoints: endpoints.length, unique, dup, fetches, counts, timings };
}

async function main() {
  invalidateCache('');

  const hub = [
    'learning-state:global',
    'scheduled-reviews',
    'library:all',
    'orchestrator:finance',
    'weakness:finance',
    'learning-state:finance',
    'onboarding-status',
    'weakness:finance',
    'orchestrator:finance',
    'library:all',
    'learning-state:finance',
  ];

  const chat = [
    'library:all',
    'weakness:finance',
    'orchestrator:finance',
    'learning-state:finance',
    'knowledge-graph:finance',
  ];

  const subjects = ['library:all', 'learning-state:finance', 'weakness:finance'];
  const mindmap = ['knowledge-graph:finance', 'weakness:finance'];

  console.log('=== Client cache simulation (50ms per network fetch) ===\n');

  const routes = [];
  for (const spec of [
    ['Hub', hub],
    ['Chat', chat],
    ['Subjects', subjects],
    ['Mindmap', mindmap],
    ['Hub (return)', hub],
  ]) {
    routes.push(await simulateRoute(spec[0], spec[1]));
  }

  let totalEndpoints = 0;
  let totalFetches = 0;
  for (const r of routes) {
    totalEndpoints += r.endpoints;
    totalFetches += r.fetches;
    console.log(`${r.name}: ${r.endpoints} hook calls → ${r.fetches} network fetches (${r.unique} unique keys)`);
  }
  console.log(`\nNavigation total: ${totalEndpoints} hook invocations → ${totalFetches} network fetches`);
  console.log('Without cache (1 fetch per hook call):', totalEndpoints, 'fetches');
  console.log('Saved:', totalEndpoints - totalFetches, 'duplicate fetches');
}

main();
