const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  let response;

  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach the VibeShield API server. Verify the backend is online and API URL configuration is correct.'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const err = payload?.error || {};
    throw new ApiError(
      response.status,
      err.code || 'REQUEST_FAILED',
      err.message || `Request failed with HTTP ${response.status}.`
    );
  }

  return payload;
}

export const api = {
  getHealth() {
    return request('/health', { method: 'GET' });
  },

  createScan(repoUrl) {
    return request('/scans', {
      method: 'POST',
      body: JSON.stringify({ repoUrl }),
    });
  },

  getScan(accessToken) {
    return request(`/scans/${encodeURIComponent(accessToken)}`, {
      method: 'GET',
    });
  },

  getHistory(tokens) {
    if (!tokens || tokens.length === 0) {
      return Promise.resolve({ scans: [] });
    }
    return request('/scans/history', {
      method: 'GET',
      headers: {
        'X-VibeShield-Tokens': tokens.join(','),
      },
    });
  },

  deleteScan(accessToken) {
    return request(`/scans/${encodeURIComponent(accessToken)}`, {
      method: 'DELETE',
    });
  },

  analyzeScan(accessToken, force = false) {
    return request(`/scans/${encodeURIComponent(accessToken)}/analyze`, {
      method: 'POST',
      body: JSON.stringify({ force }),
    });
  },
};
