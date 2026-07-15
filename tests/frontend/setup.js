import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Vitest globals are off — RTL will not auto-cleanup without this.
afterEach(() => {
  cleanup();
});
