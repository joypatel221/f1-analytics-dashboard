import type { SessionInfo } from "../api/types";
import { SESSION_LABELS } from "../hooks/useSessionParam";

interface Props {
  sessions: SessionInfo[];
  current: string;
  onChange: (key: string) => void;
}

export default function SessionPicker({ sessions, current, onChange }: Props) {
  if (!sessions.length) return null;
  return (
    <div className="session-picker">
      {sessions.map((s) => (
        <button
          key={s.key}
          className={`session-btn ${s.key === current ? "session-btn-active" : ""}`}
          onClick={() => onChange(s.key)}
        >
          {SESSION_LABELS[s.key] ?? s.label}
        </button>
      ))}
    </div>
  );
}
