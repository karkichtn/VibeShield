import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { getStoredTokens, removeStoredToken } from '../services/tokenStorage';

export function useScanHistory() {
  const [scans, setScans] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const tokens = getStoredTokens();
      const [healthRes, historyRes] = await Promise.allSettled([
        api.getHealth(),
        api.getHistory(tokens),
      ]);

      if (healthRes.status === 'fulfilled') {
        setHealth(healthRes.value);
      } else {
        setHealth(null);
      }

      if (historyRes.status === 'fulfilled') {
        setScans(historyRes.value?.scans || []);
      } else {
        setScans([]);
        if (tokens.length > 0) {
          setError(historyRes.reason?.message || 'Unable to load saved scan history.');
        }
      }
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const deleteScan = useCallback(async (accessToken) => {
    await api.deleteScan(accessToken);
    removeStoredToken(accessToken);
    setScans((prev) => prev.filter((item) => item.accessToken !== accessToken));
  }, []);

  return { scans, health, loading, error, reload: load, deleteScan };
}
