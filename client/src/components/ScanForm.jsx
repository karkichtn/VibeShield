import { AlertCircle, Crosshair, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { saveStoredToken } from '../services/tokenStorage';
import { validateRepoUrlClient } from '../utils/validation';

export function ScanForm({
  placeholder = 'https://github.com/owner/repository',
  buttonLabel = 'Scan Repository',
  compact = false,
  inputId,
  onSuccess,
  onScanningChange,
}) {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resolvedId = inputId || (compact ? 'repo-url-compact' : 'repo-url-hero');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const check = validateRepoUrlClient(url);
    if (!check.valid) {
      setError(check.message);
      return;
    }

    setSubmitting(true);
    if (onScanningChange) onScanningChange(true);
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
      if (onScanningChange) onScanningChange(false);
    }
  }

  return (
    <form className="scan-form" onSubmit={handleSubmit} noValidate>
      <div className={`scan-form-row ${submitting ? 'is-scanning' : ''}`}>
        <div className="scan-input-wrap">
          <span className="scan-prompt" aria-hidden="true">git://</span>
          <label htmlFor={resolvedId} className="sr-only">
            Public GitHub repository URL
          </label>
          <input
            id={resolvedId}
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
              <Loader2 size={14} className="spin" />
              Scanning...
            </>
          ) : (
            <>
              <Crosshair size={14} />
              {buttonLabel}
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="scan-form-error" role="alert">
          <AlertCircle size={13} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="scan-form-hint">
        <span>
          {submitting
            ? 'ACTIVE SCAN // Downloading archive & executing Semgrep in isolated temp dir...'
            : 'PUBLIC GITHUB.COM ONLY // 60 FILES MAX // 1 MB CAP // ZERO CODE EXECUTION'}
        </span>
      </div>
    </form>
  );
}
