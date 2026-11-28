import { useState } from 'react';

import type { DemoLogin } from '../lib/siteConfig';

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="copy-field">
      <span className="copy-label">{label}</span>
      <code>{value}</code>
      <button
        type="button"
        className="copy-btn"
        onClick={() => void copy()}
        aria-label={`Copy ${label.toLowerCase()}`}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export function CredentialsCard({ login, compact = false }: { login: DemoLogin; compact?: boolean }) {
  return (
    <div className={compact ? 'card credentials compact' : 'card credentials'}>
      <div className="credentials-head">
        <h3>{login.role}</h3>
        <p className="muted small">{login.description}</p>
      </div>
      <CopyField label="Email" value={login.email} />
      <CopyField label="Password" value={login.password} />
    </div>
  );
}
