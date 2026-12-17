import { AlertTriangle, ChevronDown, ChevronUp, Code2, FileCode2, Info, Sparkles } from 'lucide-react';
import { getPriorityBadgeClass } from '../utils/formatters';
import { Badge, SeverityBadge } from './Badge';

export function FindingCard({ finding, aiExplanation, expanded, onToggle, isDemo = false }) {
  return (
    <article className={`finding-card ${expanded ? 'expanded' : ''}`}>
      <button
        type="button"
        className="finding-header"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <div className="finding-main">
          <div className="finding-top-meta">
            <SeverityBadge severity={finding.severity} />
            {finding.category && <Badge variant="neutral">{finding.category}</Badge>}
            {finding.cwe && <span className="finding-rule">{finding.cwe}</span>}
            {aiExplanation && (
              <Badge variant="purple">
                <Sparkles size={11} />
                {isDemo ? 'Sample AI' : 'AI Ready'}
              </Badge>
            )}
          </div>
          <div className="finding-title">{finding.title}</div>
          <div className="finding-loc">
            <FileCode2 size={13} />
            <span>
              {finding.filePath}:{finding.line}
            </span>
          </div>
          <div className="finding-rule">{finding.ruleId}</div>
        </div>
        <span style={{ color: 'var(--text-muted)', paddingTop: 4 }}>
          {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </span>
      </button>

      {expanded && (
        <div className="finding-body">
          <div>
            <div className="finding-section-label">
              <Code2 size={13} />
              Redacted Evidence Excerpt
            </div>
            <pre className="code-block">
              <code>{finding.evidence}</code>
            </pre>
          </div>

          <div className="ai-grid">
            <div>
              <div className="finding-section-label">Scanner Description</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>{finding.explanation}</p>
            </div>
            <div>
              <div className="finding-section-label">Recommended Fix</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
                {finding.recommendedFix}
              </p>
            </div>
          </div>

          {finding.owaspReference && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Reference: <span className="mono">{finding.owaspReference}</span>
            </div>
          )}

          {aiExplanation && (
            <div className="ai-panel">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div className="finding-section-label" style={{ color: '#ddd6fe', marginBottom: 0 }}>
                  <Sparkles size={13} />
                  {isDemo ? 'Sample AI Explanation & Remediation (Demo)' : 'Gemini AI Explanation & Remediation'}
                </div>
                <span className={`badge ${getPriorityBadgeClass(aiExplanation.priority)}`}>
                  Priority: {aiExplanation.priority}
                </span>
              </div>

              <div className="ai-grid">
                <div>
                  <div className="finding-section-label">Plain-English Explanation</div>
                  <p style={{ color: 'var(--text-primary)', fontSize: 13.5 }}>
                    {aiExplanation.simpleExplanation}
                  </p>
                </div>
                <div>
                  <div className="finding-section-label">Why It Matters</div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
                    {aiExplanation.whyItMatters}
                  </p>
                </div>
              </div>

              <div>
                <div className="finding-section-label">
                  <AlertTriangle size={12} />
                  Possible Impact
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
                  {aiExplanation.possibleImpact}
                </p>
              </div>

              {aiExplanation.remediationSteps?.length > 0 && (
                <div>
                  <div className="finding-section-label">Remediation Steps</div>
                  <ol className="remediation-list">
                    {aiExplanation.remediationSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {aiExplanation.codeExample && (
                <div>
                  <div className="finding-section-label">Illustrative Remediated Example</div>
                  <pre className="code-block" style={{ borderColor: 'var(--accent-blue-border)' }}>
                    <code>{aiExplanation.codeExample}</code>
                  </pre>
                </div>
              )}

              {aiExplanation.falsePositiveNote && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    fontSize: 12.2,
                    color: 'var(--text-muted)',
                    paddingTop: 6,
                    borderTop: '1px solid rgba(148,163,184,0.12)',
                  }}
                >
                  <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{aiExplanation.falsePositiveNote}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
