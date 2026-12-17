import { Link } from 'react-router-dom';

export function BrandLogo({ to = '/', showSub = false }) {
  return (
    <Link to={to} className="brand-logo" aria-label="VibeShield Home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 36 36" width="30" height="30" fill="none">
          <rect width="36" height="36" rx="2" fill="#03070D" stroke="rgba(0,229,255,0.4)" />
          <path
            d="M18 5.5L28 9.6V17.4C28 23.6 23.6 28.4 18 30.3C12.4 28.4 8 23.6 8 17.4V9.6L18 5.5Z"
            stroke="#00E5FF"
            strokeWidth="1.6"
            fill="rgba(0,229,255,0.08)"
          />
          <path
            d="M18 9.5L24.2 12.1V17.2C24.2 21.3 21.5 24.7 18 26.1C14.5 24.7 11.8 21.3 11.8 17.2V12.1L18 9.5Z"
            stroke="#38BDF8"
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />
          <path
            d="M11.6 18H14.8L16.7 13.8L19.1 21.8L21 18H24.4"
            stroke="#E0F7FF"
            strokeWidth="1.5"
            strokeLinecap="square"
          />
        </svg>
      </span>
      <span>
        VibeShield
        {showSub && <span className="brand-sub">Cyber Ops Lab</span>}
      </span>
    </Link>
  );
}
