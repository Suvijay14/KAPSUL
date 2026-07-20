import { useEffect, useState } from 'react';
import { isBackendWarming, subscribeBackendWarming } from './backendWarming.js';

export function useBackendWarming() {
  const [warming, setWarming] = useState(isBackendWarming);

  useEffect(() => subscribeBackendWarming(setWarming), []);

  return warming;
}
