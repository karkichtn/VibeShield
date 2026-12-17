import { Link } from 'react-router-dom';

export function BrandLogo({ to = '/', showSub = false }) {
  return (
    <Link to={to} className="brand-logo" aria-label="VibeShield Home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 36 36" width="32" height="32" fill="none">
          <defs>
            <linearGradient id="vsLogoGrad" x1="4" y1="3" x2="32" y2="33" gradientUnits="userSpaceOnUse">
              <stop stopColor="#8B5CF6" />
              <stop offset="1" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <rect width="36" height="36" rx="9" fill="#0F1422" stroke="rgba(139,92,246,0.35)" />
          <path
            d="M18 6L27.6 10V17.4C27.6 23.4 23.4 28.2 18 30C12.6 28.2 8.4 23.4 8.4 17.4V10L18 6Z"
            stroke="url(#vsLogoGrad)"
            strokeWidth="1.9"
            fill="rgba(139,92,246,0.12)"
          />
          <path
            d="M12.4 18.1H15L16.7 14.3L19.1 21.7L20.8 18.1H23.6"
            stroke="#38BDF8"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span>
        VibeShield
        {showSub && <span className="brand-sub">Security Auditor</span>}
      </span>
    </Link>
  );
}
