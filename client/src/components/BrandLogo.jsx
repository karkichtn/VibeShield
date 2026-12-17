import { Link } from 'react-router-dom';

export function BrandLogo({ to = '/', showSub = false }) {
  return (
    <Link to={to} className="brand-logo" aria-label="VibeShield Home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 28 28" width="24" height="24" fill="none">
          <path d="M4 19L10.2 8.5H15.6L9.4 19H4Z" fill="#22C57E" />
          <path d="M12.4 19L18.6 8.5H24L17.8 19H12.4Z" stroke="#EEF2EE" strokeWidth="1.7" />
          <circle cx="21.5" cy="6.2" r="2.1" fill="#22C57E" />
        </svg>
      </span>
      <span>
        VibeShield
        {showSub && <span className="brand-sub">Control Plane</span>}
      </span>
    </Link>
  );
}
