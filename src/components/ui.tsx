import type { ReactNode } from 'react';
import { Atom, CircleHelp, Download } from 'lucide-react';

export function Badge({ children, tone = '' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="note">
      <CircleHelp size={17} />
      <div>{children}</div>
    </div>
  );
}
export function ExportButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="button secondary small" onClick={onClick}>
      <Download size={15} /> Export JSON
    </button>
  );
}
export function Metric({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: ReactNode;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <div className="metric">
      <div className="metric-label">
        {label}
        {icon}
      </div>
      <div className="metric-value">{value}</div>
      <p>{detail}</p>
    </div>
  );
}
export function Intro({
  eyebrow,
  title,
  children,
  badge,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  badge: string;
}) {
  return (
    <div className="intro">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
      <div className="intro-art" aria-hidden="true">
        <Atom size={84} strokeWidth={0.8} />
        <span>{badge}</span>
      </div>
    </div>
  );
}
