const OWNER_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/;
const REPO_REGEX = /^[a-zA-Z0-9._-]{1,100}$/;

export function validateRepoUrlClient(rawInput) {
  const value = String(rawInput || '').trim();
  if (!value) {
    return { valid: false, message: 'Enter a public GitHub repository URL to begin.' };
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return {
      valid: false,
      message: 'Use the full HTTPS URL format: https://github.com/owner/repository',
    };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, message: 'Only HTTPS GitHub URLs are permitted.' };
  }

  if (parsed.hostname.toLowerCase() !== 'github.com') {
    return { valid: false, message: 'Only public github.com repository URLs are supported.' };
  }

  if (parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) {
    return {
      valid: false,
      message: 'Provide only the base repository URL without query params, ports, or credentials.',
    };
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length !== 2) {
    return {
      valid: false,
      message: 'URL must target a repository root: https://github.com/owner/repository',
    };
  }

  const owner = parts[0];
  const repo = parts[1].endsWith('.git') ? parts[1].slice(0, -4) : parts[1];

  if (!OWNER_REGEX.test(owner) || !REPO_REGEX.test(repo) || repo === '.' || repo === '..' || repo.includes('..')) {
    return { valid: false, message: 'Repository owner or name contains invalid characters.' };
  }

  return {
    valid: true,
    normalizedUrl: `https://github.com/${owner}/${repo}`,
    fullName: `${owner}/${repo}`,
  };
}
