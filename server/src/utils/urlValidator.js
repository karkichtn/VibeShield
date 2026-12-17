import { AppError } from './AppError.js';

const RESERVED_OWNERS = new Set([
  'about',
  'account',
  'apps',
  'blog',
  'collections',
  'contact',
  'customer-stories',
  'enterprise',
  'events',
  'explore',
  'features',
  'gist',
  'github-copilot',
  'issues',
  'login',
  'logout',
  'marketplace',
  'new',
  'notifications',
  'orgs',
  'organizations',
  'pricing',
  'pulls',
  'search',
  'security',
  'session',
  'settings',
  'signup',
  'site',
  'sponsors',
  'stars',
  'topics',
  'trending',
  'watching',
]);

const OWNER_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/;
const REPO_REGEX = /^[a-zA-Z0-9._-]{1,100}$/;
const IPV4_REGEX = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/**
 * Strictly validates and canonicalizes a public GitHub repository URL.
 * Accepts only: https://github.com/<owner>/<repo>[.git][/]
 * Rejects HTTP, local addresses, credentials, ports, query strings, fragments, and non-GitHub hosts.
 */
export function validateGitHubRepoUrl(rawInput) {
  if (typeof rawInput !== 'string') {
    throw new AppError(400, 'INVALID_REPO_URL', 'Repository URL must be a string.');
  }

  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError(
      400,
      'INVALID_REPO_URL',
      'Please enter a valid public GitHub repository URL (e.g., https://github.com/owner/repository).'
    );
  }

  if (/\s/.test(trimmed)) {
    throw new AppError(400, 'INVALID_REPO_URL', 'Repository URL must not contain whitespace.');
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError(
      400,
      'INVALID_REPO_URL',
      'Malformed URL. Use the format https://github.com/owner/repository.'
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new AppError(400, 'INVALID_REPO_URL', 'Only HTTPS GitHub repository URLs are accepted.');
  }

  if (parsed.username || parsed.password) {
    throw new AppError(400, 'INVALID_REPO_URL', 'Repository URL must not contain embedded credentials.');
  }

  if (parsed.port || /^https:\/\/[^/?#]*:\d+(?:[/?#]|$)/i.test(trimmed)) {
    throw new AppError(400, 'INVALID_REPO_URL', 'Custom ports are not permitted in repository URLs.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local') || IPV4_REGEX.test(hostname) || hostname.includes(':')) {
    throw new AppError(400, 'INVALID_REPO_URL', 'Local addresses and IP addresses are not allowed.');
  }

  if (hostname !== 'github.com') {
    throw new AppError(400, 'INVALID_REPO_URL', 'Only public github.com repository URLs are supported.');
  }

  if (parsed.search || parsed.hash) {
    throw new AppError(
      400,
      'INVALID_REPO_URL',
      'Please provide the base repository URL without query parameters or fragments.'
    );
  }

  // Decode and split path segments safely
  const rawSegments = parsed.pathname.split('/').filter(Boolean);
  if (rawSegments.length !== 2) {
    throw new AppError(
      400,
      'INVALID_REPO_URL',
      'URL must point directly to a repository root: https://github.com/owner/repository.'
    );
  }

  let [owner, repo] = rawSegments;
  if (repo.endsWith('.git')) {
    repo = repo.slice(0, -4);
  }

  if (!OWNER_REGEX.test(owner) || RESERVED_OWNERS.has(owner.toLowerCase())) {
    throw new AppError(400, 'INVALID_REPO_URL', 'Invalid or reserved GitHub owner name.');
  }

  if (!REPO_REGEX.test(repo) || repo === '.' || repo === '..' || repo.includes('..')) {
    throw new AppError(400, 'INVALID_REPO_URL', 'Invalid GitHub repository name.');
  }

  const fullName = `${owner}/${repo}`;
  return {
    owner,
    repo,
    fullName,
    url: `https://github.com/${fullName}`,
  };
}
