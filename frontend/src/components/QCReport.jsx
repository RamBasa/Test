import { ShieldCheck, ShieldAlert } from 'lucide-react';

export default function QCReport({ qcReport }) {
  if (!qcReport) return null;

  return (
    <div data-testid="qc-report-container" className="w-full border-t border-[#2A2A2A] bg-[#050505] p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        {qcReport.valid ? (
          <ShieldCheck size={14} className="text-[#00FF66]" />
        ) : (
          <ShieldAlert size={14} className="text-[#FF0033]" />
        )}
        <span className="font-mono text-xs uppercase tracking-widest text-[#888888]">
          QC Report
        </span>
        <span className={`font-mono text-[10px] uppercase tracking-widest ${
          qcReport.valid ? 'text-[#00FF66]' : 'text-[#FF0033]'
        }`}>
          {qcReport.valid ? 'PASS' : 'FAIL'}
        </span>
      </div>

      {/* Checks Table */}
      <table className="w-full text-left font-mono text-xs">
        <thead>
          <tr className="border-b border-[#2A2A2A]">
            <th className="pb-2 text-[#888888] uppercase tracking-widest text-[10px] font-medium">Status</th>
            <th className="pb-2 text-[#888888] uppercase tracking-widest text-[10px] font-medium">Check</th>
          </tr>
        </thead>
        <tbody>
          {qcReport.issues.map((issue, i) => {
            const isPass = issue.toLowerCase().includes('passed') || issue.toLowerCase().includes('minor');
            return (
              <tr key={i} className="border-b border-[#2A2A2A]/50">
                <td className="py-1.5 pr-3">
                  <span className={`${isPass ? 'text-[#00FF66]' : 'text-[#FF0033]'}`}>
                    {isPass ? 'OK' : 'FAIL'}
                  </span>
                </td>
                <td className={`py-1.5 ${isPass ? 'text-[#FAFAFA]' : 'text-[#FF0033]'}`}>
                  {issue}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {qcReport.element_count !== undefined && (
        <span className="font-mono text-[10px] text-[#555555]">
          Elements detected: {qcReport.element_count}
        </span>
      )}
    </div>
  );
}
