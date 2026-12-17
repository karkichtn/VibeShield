// Clearly labeled illustrative demo report. Never stored as a real scan or mixed with user history.

export const DEMO_REPORT_ID = 'demo';

export const DEMO_SCAN_REPORT = {
  isDemo: true,
  repositoryName: 'acme-demo/vibe-notes-sample',
  repositoryUrl: 'https://github.com/acme-demo/vibe-notes-sample',
  defaultBranch: 'main',
  scannedAt: '2026-12-15T14:20:00.000Z',
  filesScanned: 24,
  totalBytesScanned: 84210,
  truncated: false,
  skippedFiles: 6,
  scannerErrorsCount: 0,
  score: 21,
  scoreLabel: 'High Risk',
  severityCounts: {
    critical: 2,
    high: 1,
    medium: 1,
    low: 2,
    total: 6,
  },
  disclaimer:
    'SAMPLE DEMO DATA — This fictional report demonstrates VibeShield’s dashboard, findings triage, Gemini explanation layout, and PDF export. It is not the result of a live repository scan.',
  findings: [
    {
      id: 'demo-f1',
      ruleId: 'vibeshield.secrets.aws-access-key',
      title: 'Hardcoded AWS Access Key ID',
      severity: 'critical',
      category: 'Secrets & Credentials',
      filePath: 'server/config/storage.js',
      line: 14,
      column: 18,
      evidence: 'const accessKeyId = "AKIA***[REDACTED]";',
      explanation:
        'Long-lived AWS access key identifiers committed to source control expose cloud infrastructure to unauthorized access if paired with a secret key.',
      recommendedFix:
        'Revoke and rotate the key in AWS IAM immediately, move credentials to environment variables or AWS Secrets Manager, and prefer short-lived IAM roles/OIDC federation.',
      cwe: 'CWE-798',
      owaspReference: 'A07:2021 Identification and Authentication Failures',
    },
    {
      id: 'demo-f2',
      ruleId: 'vibeshield.node.unsafe-child-process',
      title: 'Unsafe child_process Shell Execution',
      severity: 'critical',
      category: 'Command Injection',
      filePath: 'server/services/exportPdf.js',
      line: 42,
      column: 5,
      evidence: 'execSync(`wkhtmltopdf ${userProvidedTitle}.html out.pdf`);',
      explanation:
        'Invoking system commands through a shell (exec, execSync, or shell: true) makes applications vulnerable to command injection if any interpolated string contains attacker-controlled data.',
      recommendedFix:
        'Use execFile or spawn with a fixed executable path, pass arguments as a discrete array, keep shell: false, and strictly validate all dynamic arguments against an allowlist.',
      cwe: 'CWE-78',
      owaspReference: 'A03:2021 Injection',
    },
    {
      id: 'demo-f3',
      ruleId: 'vibeshield.tls.disabled-verification-js',
      title: 'Disabled TLS Certificate Verification',
      severity: 'high',
      category: 'Transport Security',
      filePath: 'server/lib/webhookClient.js',
      line: 27,
      column: 9,
      evidence: 'agent: new https.Agent({ rejectUnauthorized: false })',
      explanation:
        'Disabling TLS certificate validation allows man-in-the-middle attackers to intercept, read, and tamper with encrypted HTTPS traffic silently.',
      recommendedFix:
        'Remove rejectUnauthorized: false and NODE_TLS_REJECT_UNAUTHORIZED=0. For internal or self-signed certificates, configure a trusted CA bundle via the ca option or NODE_EXTRA_CA_CERTS.',
      cwe: 'CWE-295',
      owaspReference: 'A02:2021 Cryptographic Failures',
    },
    {
      id: 'demo-f4',
      ruleId: 'vibeshield.react.dangerously-set-inner-html',
      title: 'Dangerous dangerouslySetInnerHTML Usage',
      severity: 'medium',
      category: 'Cross-Site Scripting (XSS)',
      filePath: 'client/src/components/NotePreview.jsx',
      line: 19,
      column: 11,
      evidence: '<div dangerouslySetInnerHTML={{ __html: note.renderedHtml }} />',
      explanation:
        'dangerouslySetInnerHTML opts out of React’s built-in output escaping. Rendering unsanitized user, API, or LLM-generated HTML can introduce cross-site scripting vulnerabilities.',
      recommendedFix:
        'Render structured React JSX elements whenever possible. If raw HTML is unavoidable, sanitize it with DOMPurify using a strict tag/attribute allowlist right before rendering.',
      cwe: 'CWE-79',
      owaspReference: 'A03:2021 Injection',
    },
    {
      id: 'demo-f5',
      ruleId: 'vibeshield.js.unsafe-innerhtml',
      title: 'Unsafe innerHTML / DOM Injection Sink',
      severity: 'low',
      category: 'Cross-Site Scripting (XSS)',
      filePath: 'client/src/utils/toast.js',
      line: 9,
      column: 3,
      evidence: 'bannerEl.innerHTML = messageText;',
      explanation:
        'Note: Assigned severity downgraded to Low in this sample for illustration of all four severity tiers. Direct innerHTML sinks allow HTML injection when passed untrusted text.',
      recommendedFix:
        'Use bannerEl.textContent = messageText when rendering plain text notifications.',
      cwe: 'CWE-79',
      owaspReference: 'A03:2021 Injection',
    },
    {
      id: 'demo-f6',
      ruleId: 'vibeshield.secrets.hardcoded-password-token',
      title: 'Sample Config Placeholder Review',
      severity: 'low',
      category: 'Configuration Hygiene',
      filePath: 'scripts/seed-local.js',
      line: 11,
      column: 7,
      evidence: 'const jwtSecret = "[REDACTED]";',
      explanation:
        'Sample informational finding showing how non-production seed scripts should still pull signing values from local environment files instead of committing literals.',
      recommendedFix:
        'Read local seed secrets from process.env and provide an empty .env.example template.',
      cwe: 'CWE-798',
      owaspReference: 'A07:2021 Identification and Authentication Failures',
    },
  ],
  aiAnalysis: {
    status: 'completed',
    model: 'sample-preview (not live Gemini output)',
    generatedAt: '2026-12-15T14:21:00.000Z',
    executiveSummary:
      'Sample AI summary: This fictional demo repository exhibits two critical issues — a hardcoded AWS access key pattern and shell-interpolated command execution — alongside disabled TLS verification and unescaped HTML rendering. Remediating the credential exposure and shell injection first would sharply reduce immediate compromise risk.',
    overallRiskAssessment:
      'Demonstrates how VibeShield pairs deterministic rule hits with plain-English prioritization. Remember: static analysis produces false-positive candidates and never replaces dependency auditing, code review, or penetration testing.',
    topPriorities: [
      'Rotate the exposed AWS IAM credential in server/config/storage.js and purge it from git history.',
      'Replace execSync string interpolation in server/services/exportPdf.js with spawn/execFile using shell: false.',
      'Re-enable TLS certificate validation in server/lib/webhookClient.js.',
      'Sanitize rendered HTML in NotePreview.jsx with DOMPurify before passing to dangerouslySetInnerHTML.',
    ],
    findingAnalyses: [
      {
        findingId: 'demo-f1',
        simpleExplanation:
          'A string matching an AWS IAM access key ID format is written directly into storage configuration code.',
        whyItMatters:
          'Public repositories are continuously scanned by automated bots looking for cloud credentials within seconds of a push.',
        possibleImpact:
          'Unauthorized S3 bucket access, unexpected cloud billing, or lateral movement depending on the IAM policy attached to the key.',
        remediationSteps: [
          'Deactivate and delete the key inside AWS IAM immediately.',
          'Review AWS CloudTrail logs for unauthorized API activity.',
          'Switch to IAM roles for services or load credentials from process.env / Secrets Manager.',
        ],
        codeExample:
          'const s3Client = new S3Client({\n  region: process.env.AWS_REGION,\n  // Credentials loaded automatically from IAM role or environment\n});',
        priority: 'Immediate',
        falsePositiveNote:
          'If this key is intentionally fake documentation data, replace it with an obvious placeholder such as YOUR_AWS_ACCESS_KEY_HERE.',
      },
      {
        findingId: 'demo-f2',
        simpleExplanation:
          'The code passes a template string directly to execSync(), which hands the string to an OS shell interpreter.',
        whyItMatters:
          'Shell metacharacters like ;, &&, or $() inside userProvidedTitle can break out of the intended command.',
        possibleImpact:
          'Remote code execution (RCE) on the server hosting the PDF export service.',
        remediationSteps: [
          'Replace execSync with child_process.execFile or spawn.',
          'Pass arguments as an array with shell: false.',
          'Validate filenames against a strict allowlist (e.g., alphanumeric and hyphens only).',
        ],
        codeExample:
          "import { execFile } from 'node:child_process';\nexecFile('wkhtmltopdf', [safeInputPath, safeOutputPath], { shell: false }, cb);",
        priority: 'Immediate',
        falsePositiveNote:
          'Even if the variable looks internal today, future refactors often wire request parameters into helper functions.',
      },
      {
        findingId: 'demo-f3',
        simpleExplanation:
          'The custom HTTPS agent explicitly disables verification of the remote server’s TLS certificate.',
        whyItMatters:
          'Without certificate checking, HTTPS encrypts the wire without confirming who is on the other end.',
        possibleImpact:
          'Man-in-the-middle attackers can intercept webhook payloads, auth headers, or tamper with responses.',
        remediationSteps: [
          'Delete rejectUnauthorized: false from the HTTPS agent options.',
          'If talking to an internal CA, pass its certificate file via the ca property or NODE_EXTRA_CA_CERTS.',
        ],
        codeExample:
          "import fs from 'node:fs';\nimport https from 'node:https';\nconst agent = new https.Agent({ ca: fs.readFileSync(process.env.INTERNAL_CA_PATH) });",
        priority: 'High',
        falsePositiveNote:
          'Sometimes left behind from local self-signed development setups; gate dev-only overrides explicitly.',
      },
      {
        findingId: 'demo-f4',
        simpleExplanation:
          'React renders raw HTML stored in note.renderedHtml without its normal escaping protections.',
        whyItMatters:
          'Any unescaped script tag or inline event handler (onerror=) executes in the browser of everyone viewing the note.',
        possibleImpact:
          'Account takeover via stolen sessions or unauthorized actions performed as the victim user.',
        remediationSteps: [
          'Sanitize note.renderedHtml with DOMPurify.sanitize() immediately before rendering.',
          'Enforce a Content Security Policy (CSP) header to reduce XSS blast radius.',
        ],
        codeExample:
          "import DOMPurify from 'dompurify';\nconst safeHtml = DOMPurify.sanitize(note.renderedHtml);\nreturn <div dangerouslySetInnerHTML={{ __html: safeHtml }} />;",
        priority: 'Medium',
        falsePositiveNote:
          'Safe only if note.renderedHtml is strictly static developer-authored markup or already sanitized with a strict allowlist.',
      },
    ],
  },
};
