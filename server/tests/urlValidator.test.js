import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateGitHubRepoUrl } from '../src/utils/urlValidator.js';

describe('validateGitHubRepoUrl', () => {
  it('accepts valid public HTTPS GitHub repository URLs', () => {
    const result = validateGitHubRepoUrl('https://github.com/facebook/react');
    assert.deepEqual(result, {
      owner: 'facebook',
      repo: 'react',
      fullName: 'facebook/react',
      url: 'https://github.com/facebook/react',
    });
  });

  it('normalizes trailing slash and .git suffix', () => {
    const withSlash = validateGitHubRepoUrl('https://github.com/expressjs/express/');
    assert.equal(withSlash.url, 'https://github.com/expressjs/express');

    const withGit = validateGitHubRepoUrl('https://github.com/vercel/next.js.git');
    assert.equal(withGit.url, 'https://github.com/vercel/next.js');
    assert.equal(withGit.fullName, 'vercel/next.js');
  });

  it('rejects HTTP, non-GitHub hosts, localhost, and IP addresses', () => {
    const invalid = [
      'http://github.com/owner/repo',
      'https://gitlab.com/owner/repo',
      'https://www.github.com/owner/repo',
      'http://localhost:3000/owner/repo',
      'https://localhost/owner/repo',
      'https://127.0.0.1/owner/repo',
      'https://192.168.1.10/owner/repo',
      'https://github.com.evil.com/owner/repo',
    ];

    for (const url of invalid) {
      assert.throws(() => validateGitHubRepoUrl(url), (err) => err.code === 'INVALID_REPO_URL', `Should reject: ${url}`);
    }
  });

  it('rejects embedded credentials, ports, query strings, fragments, and subpaths', () => {
    const invalid = [
      'https://user:pass@github.com/owner/repo',
      'https://github.com:443/owner/repo',
      'https://github.com/owner/repo?tab=readme',
      'https://github.com/owner/repo#section',
      'https://github.com/owner/repo/tree/main',
      'https://github.com/owner',
      'https://github.com/settings/tokens',
      'https://github.com/owner/..',
      'not-a-url',
      '',
    ];

    for (const url of invalid) {
      assert.throws(() => validateGitHubRepoUrl(url), (err) => err.code === 'INVALID_REPO_URL', `Should reject: ${url}`);
    }
  });
});
