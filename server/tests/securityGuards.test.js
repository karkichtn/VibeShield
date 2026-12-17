import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateAndSanitizeAiResponse } from '../src/services/geminiService.js';
import { extractFilesFromTarBuffer, isSupportedRepoPath } from '../src/services/githubService.js';

function makeTarEntry(name, content, typeflag = '0') {
  const header = Buffer.alloc(512, 0);
  header.write(name, 0, Math.min(name.length, 100), 'utf8');
  header.write('0000644\0', 100, 8, 'ascii');
  const body = Buffer.from(content, 'utf8');
  header.write(body.length.toString(8).padStart(11, '0') + '\0', 124, 12, 'ascii');
  header.write(typeflag, 156, 1, 'ascii');
  header.write('ustar\0', 257, 6, 'ascii');
  const paddedLen = Math.ceil(body.length / 512) * 512;
  const dataBlock = Buffer.alloc(paddedLen, 0);
  body.copy(dataBlock, 0);
  return Buffer.concat([header, dataBlock]);
}

describe('security guardrails', () => {
  it('excludes unnecessary, lockfile, minified, and traversal paths from GitHub scanning', () => {
    const excluded = [
      'node_modules/express/index.js',
      'vendor/bundle/lib.rb',
      '.git/config',
      'dist/app.js',
      'build/output.js',
      'coverage/lcov.info',
      'package-lock.json',
      'yarn.lock',
      'pnpm-lock.yaml',
      'assets/app.min.js',
      '../etc/passwd',
      '/etc/passwd',
      'src/../../secret.env',
      'images/logo.png',
    ];
    for (const filePath of excluded) {
      assert.equal(isSupportedRepoPath(filePath), false, `Should exclude ${filePath}`);
    }

    const included = [
      'src/index.js',
      'server/routes/auth.ts',
      'app/main.py',
      'config/settings.yml',
      '.env',
      '.env.example',
      'Dockerfile',
      'docker-compose.yml',
      'infra/main.tf',
    ];
    for (const filePath of included) {
      assert.equal(isSupportedRepoPath(filePath), true, `Should include ${filePath}`);
    }
  });

  it('strips invented finding IDs and redacts secrets inside AI code examples', () => {
    const allowed = [{ id: 'real-finding-1' }];
    const fakeKey = 'AKIA' + '9X8W7V6U5T4S3R2Q';

    const sanitized = validateAndSanitizeAiResponse(
      {
        executiveSummary: 'Summary for real finding.',
        overallRiskAssessment: 'Static analysis is not exhaustive.',
        topPriorities: ['Fix real-finding-1 first.'],
        findingAnalyses: [
          {
            findingId: 'invented-by-llm-999',
            simpleExplanation: 'Hallucinated issue',
            whyItMatters: 'Fake',
            possibleImpact: 'Fake',
            remediationSteps: ['Do not include'],
            codeExample: '',
            priority: 'Immediate',
            falsePositiveNote: '',
          },
          {
            findingId: 'real-finding-1',
            simpleExplanation: 'Real issue explanation.',
            whyItMatters: 'Matters.',
            possibleImpact: 'Impact.',
            remediationSteps: ['Rotate key', 'Use env var'],
            codeExample: `const k = "${fakeKey}";`,
            priority: 'Immediate',
            falsePositiveNote: 'Check test fixtures.',
          },
          {
            findingId: 'real-finding-1', // duplicate should be deduplicated
            simpleExplanation: 'Duplicate entry.',
            whyItMatters: 'Dup',
            possibleImpact: 'Dup',
            remediationSteps: ['Dup'],
            codeExample: '',
            priority: 'Low',
            falsePositiveNote: '',
          },
        ],
      },
      allowed
    );

    assert.equal(sanitized.findingAnalyses.length, 1);
    assert.equal(sanitized.findingAnalyses[0].findingId, 'real-finding-1');
    assert.equal(sanitized.findingAnalyses[0].codeExample.includes(fakeKey), false);
    assert.match(sanitized.findingAnalyses[0].codeExample, /AKIA\*\*\*\[REDACTED\]/);
  });

  it('extracts only regular supported files from tar archives and blocks symlinks/traversal', () => {
    const tar = Buffer.concat([
      makeTarEntry('owner-repo-abc123/src/app.js', 'console.log("ok");', '0'),
      makeTarEntry('owner-repo-abc123/src/link.js', '/etc/passwd', '2'), // symlink
      makeTarEntry('owner-repo-abc123/../escape.js', 'evil()', '0'), // traversal
      makeTarEntry('owner-repo-abc123/node_modules/pkg/index.js', 'eval(1)', '0'), // excluded dir
      Buffer.alloc(1024, 0),
    ]);

    const { candidates } = extractFilesFromTarBuffer(tar);
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].path, 'src/app.js');
    assert.equal(candidates[0].content.toString('utf8'), 'console.log("ok");');
  });
});
