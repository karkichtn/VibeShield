import { AlertCircle, Github, Loader2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { saveStoredToken } from '../services/tokenStorage';
import { validateRepoUrlClient } from '../utils/validation';

export function ScanForm({
  placeholder = 'https://github.com/owner/repository',
  buttonLabel = 'Scan Repository',
  compact = false,
  onSuccess,
}) {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const check = validateRepoUrlClient(url);
    if (!check.valid) {
      setError(check.message);
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.createScan(check.normalizedUrl);
      if (result?.accessToken) {
        saveStoredToken(result.accessToken);
        if (onSuccess) onSuccess(result);
        navigate(`/scans/${result.accessToken}`, { state: { scan: result.scan } });
      } else {
        setError('Scan finished without returning an access token.');
      }
    } catch (err) {
      setError(err?.message || 'Failed to scan repository. Please verify backend status.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="scan-form" onSubmit={handleSubmit} noValidate>
      <div className="scan-form-row">
        <div className="scan-input-wrap">
          <Github size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <label htmlFor={compact ? 'repo-url-compact' : 'repo-url-hero'} className="sr-only">
            Public GitHub repository URL
          </label>
          <input
            id={compact ? 'repo-url-compact' : 'repo-url-hero'}
            type="url"
            className="scan-input"
            placeholder={placeholder}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError('');
            }}
            disabled={submitting}
            autoComplete="off"
            spellCheck="false"
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 size={16} className="spin" />
              Scanning...
            </>
          ) : (
            <>
              <ShieldCheck size={16} />
              {buttonLabel}
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="scan-form-error" role="alert">
          <AlertCircle size={14} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="scan-form-hint">
        <span>
          {submitting
            ? 'Fetching bounded source files via GitHub REST API and running Semgrep in an isolated temp directory...'
            : 'Public github.com repos only • Max 60 files / 1 MB • Never executes repo code'}
        </span>
      </div>
    </form>
  );
}
