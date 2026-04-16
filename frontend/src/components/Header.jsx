import { Download, History, Code2 } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function Header({ currentJobId, currentJobStatus, onToggleHistory, showHistory }) {
  const canExport = currentJobStatus === 'complete';

  const handleExport = () => {
    if (!canExport || !currentJobId) return;
    window.open(`${BACKEND_URL}/api/download/${currentJobId}`, '_blank');
  };

  return (
    <header
      data-testid="app-header"
      className="h-14 w-full border-b border-[#2A2A2A] bg-[#050505] flex items-center justify-between px-6 z-10 shrink-0"
    >
      <div className="flex items-center gap-3">
        <Code2 size={20} className="text-[#FF4400]" />
        <h1 className="font-heading text-base tracking-tight text-[#FAFAFA] uppercase">
          HTML Studio
        </h1>
        <span className="font-mono text-[10px] tracking-widest text-[#888888] uppercase mt-0.5">
          Image to Code
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          data-testid="history-toggle-btn"
          onClick={onToggleHistory}
          className={`rounded-none bg-transparent border px-3 py-1.5 font-mono text-xs uppercase tracking-wider transition-none flex items-center gap-2 ${
            showHistory
              ? 'border-[#FF4400] text-[#FF4400]'
              : 'border-[#2A2A2A] text-[#FAFAFA] hover:border-[#FAFAFA] hover:bg-[#111111]'
          }`}
        >
          <History size={14} />
          History
        </button>
        <button
          data-testid="header-export-btn"
          onClick={handleExport}
          disabled={!canExport}
          className={`rounded-none px-4 py-1.5 font-mono text-xs uppercase tracking-wider transition-none flex items-center gap-2 border ${
            canExport
              ? 'bg-[#FF4400] text-[#FAFAFA] border-transparent hover:bg-[#CC3300] cursor-pointer'
              : 'bg-[#111111] text-[#555555] border-[#2A2A2A] cursor-not-allowed'
          }`}
        >
          <Download size={14} />
          Export ZIP
        </button>
      </div>
    </header>
  );
}
