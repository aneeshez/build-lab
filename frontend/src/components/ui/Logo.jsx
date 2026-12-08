import { APP_NAME } from '../../config/app';

/** Brand mark + name used at the top of the sidebar. */
export default function Logo() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
      <svg width="24" height="26" viewBox="0 0 24 26" fill="none" aria-hidden="true">
        <path d="M4 3v20M20 3v20M4 13h16M10 3v6M14 3v6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span style={{ fontSize: 26, lineHeight: '30px', fontWeight: 500 }}>{APP_NAME}</span>
    </span>
  );
}
