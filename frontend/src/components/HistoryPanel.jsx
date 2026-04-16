import { Clock, CheckCircle2, XCircle, Loader2, FileCode } from 'lucide-react';

export default function HistoryPanel({ history, onSelect, currentJobId }) {
  if (!history.length) {
    return (
      <div data-testid="history-list" className="flex flex-col items-center justify-center py-12 gap-3">
        <Clock size={20} className="text-[#555555]" />
        <span className="font-mono text-xs text-[#555555] uppercase tracking-wider">
          No history yet
        </span>
      </div>
    );
  }

  return (
    <div data-testid="history-list" className="flex flex-col gap-1">
      <div className="flex items-center gap-2 mb-3">
        <FileCode size={14} className="text-[#FF4400]" />
        <span className="font-mono text-xs uppercase tracking-widest text-[#888888]">
          History ({history.length})
        </span>
      </div>
      {history.map((item) => {
        const isActive = item.id === currentJobId;
        return (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            data-testid={`history-item-${item.id}`}
            className={`history-item w-full text-left p-3 border flex items-center gap-3 ${
              isActive
                ? 'border-[#FF4400] bg-[#111111]'
                : 'border-[#2A2A2A] bg-[#0A0A0A] hover:border-[#FF4400]'
            }`}
          >
            {item.status === 'complete' && <CheckCircle2 size={14} className="text-[#00FF66] shrink-0" />}
            {item.status === 'error' && <XCircle size={14} className="text-[#FF0033] shrink-0" />}
            {['queued', 'analyzing', 'generating', 'validating'].includes(item.status) && (
              <Loader2 size={14} className="text-[#FF4400] animate-spin shrink-0" />
            )}
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-mono text-xs text-[#FAFAFA] truncate">
                {item.filename}
              </span>
              <span className="font-mono text-[10px] text-[#555555] uppercase">
                {item.status} &middot; {new Date(item.created_at).toLocaleTimeString()}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
