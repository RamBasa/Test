import DropZone from './DropZone';
import PipelineStatus from './PipelineStatus';
import QCReport from './QCReport';
import HistoryPanel from './HistoryPanel';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

export default function LeftPanel({
  onUpload,
  jobData,
  isProcessing,
  showHistory,
  history,
  onSelectHistory,
  currentJobId
}) {
  const [showJson, setShowJson] = useState(false);

  return (
    <div className="w-1/3 min-w-[320px] max-w-md h-full border-r border-[#2A2A2A] bg-[#050505] overflow-y-auto p-6 flex flex-col gap-6">
      {showHistory ? (
        <HistoryPanel
          history={history}
          onSelect={onSelectHistory}
          currentJobId={currentJobId}
        />
      ) : (
        <>
          {/* Upload Area */}
          <DropZone onUpload={onUpload} isProcessing={isProcessing} />

          {/* Pipeline Status */}
          {jobData && (
            <PipelineStatus
              status={jobData.status}
              pipelineStep={jobData.pipeline_step}
              error={jobData.error}
            />
          )}

          {/* Structured JSON */}
          {jobData?.structured_json && (
            <div className="flex flex-col gap-2">
              <button
                onClick={() => setShowJson(!showJson)}
                className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#888888] hover:text-[#FAFAFA]"
                data-testid="toggle-json-btn"
              >
                {showJson ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                Structured JSON
              </button>
              {showJson && (
                <div
                  data-testid="json-viewer"
                  className="w-full bg-[#0A0A0A] border border-[#2A2A2A] p-4 overflow-x-auto max-h-[300px] overflow-y-auto"
                >
                  <pre className="font-mono text-xs text-[#FAFAFA] whitespace-pre-wrap">
                    {JSON.stringify(jobData.structured_json, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* QC Report */}
          {jobData?.qc_report && <QCReport qcReport={jobData.qc_report} />}
        </>
      )}
    </div>
  );
}
