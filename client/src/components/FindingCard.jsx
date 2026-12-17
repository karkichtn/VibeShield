import { AlertTriangle, ChevronDown, ChevronUp, Code2, FileCode2, Info, Sparkles } from 'lucide-react';
import { getPriorityBadgeClass } from '../utils/formatters';
import { Badge, SeverityBadge } from './Badge';

export function FindingCard({ finding, aiExplanation, expanded, onToggle, isDemo = false }) {
  return (
    <article
      className={`finding-card ${expanded ? 'expanded' : ''}`}
      data-severity={finding.severity}
      id={`finding-${finding.id}`}
    >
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
              <Badge variant="cyan">
                <Sparkles size={10} />
                {isDemo ? 'Sample AI' : 'AI Ready'}
              </Badge>
            )}
          </div>
          <div className="finding-title">{finding.title}</div>
          <div className="finding-loc">
            <FileCode2 size={12} />
            <span>
              {finding.filePath}:{finding.line}
            </span>
          </div>
          <div className="finding-rule">{finding.ruleId}</div>
        </div>
        <span style={{ color: 'var(--cyan)', paddingTop: 4 }}>
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {expanded && (
        <div className="finding-body">
          <div>
            <div className="finding-section-label">
              <Code2 size={12} />
              Redacted Evidence Excerpt
            </div>
            <pre className="code-block">
              <code>{finding.evidence}</code>
            </pre>
          </div>

          <div className="ai-grid">
            <div>
              <div className="finding-section-label">Scanner Description</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{finding.explanation}</p>
            </div>
            <div>
              <div className="finding-section-label">Recommended Fix</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                {finding.recommendedFix}
              </p>
            </div>
          </div>

          {finding.owaspReference && (
            <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              REF // {finding.owaspReference}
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
                <div className="finding-section-label" style={{ color: 'var(--cyan)', marginBottom: 0 }}>
                  <Sparkles size={12} />
                  {isDemo ? 'Sample AI Explanation (Demo)' : 'Gemini AI Explanation & Remediation'}
                </div>
                <span className={`badge ${getPriorityBadgeClass(aiExplanation.priority)}`}>
                  Priority: {aiExplanation.priority}
                </span>
              </div>

              <div className="ai-grid">
                <div>
                  <div className="finding-section-label">Plain-English Explanation</div>
                  <p style={{ color: 'var(--text-primary)', fontSize: 13 }}>
                    {aiExplanation.simpleExplanation}
                  </p>
                </div>
                <div>
                  <div className="finding-section-label">Why It Matters</div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                    {aiExplanation.whyItMatters}
                  </p>
                </div>
              </div>

              <div>
                <div className="finding-section-label">
                  <AlertTriangle size={11} />
                  Possible Impact
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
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
                  <div className="finding-section-label">Illustrative Remediated Code</div>
                  <pre className="code-block" style={{ borderLeftColor: 'var(--cyan)' }}>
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
                    fontSize: 11.5,
                    color: 'var(--text-muted)',
                    paddingTop: 8,
                    borderTop: '1px solid var(--line-dim)',
                  }}
                >
                  <Info size={13} style={{ flexShrink: 0, marginTop: 2 }} />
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
