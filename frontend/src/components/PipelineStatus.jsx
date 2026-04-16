import { Loader2, CheckCircle2, XCircle, Clock } from 'lucide-react';

const steps = [
  { key: 'analyzing', label: 'LLaVA Analysis', description: 'Extracting UI structure...' },
  { key: 'generating', label: 'Gemma Generation', description: 'Building HTML...' },
  { key: 'validating', label: 'QC Validation', description: 'Checking output...' },
];

function getStepState(stepKey, currentStatus) {
  const order = ['queued', 'analyzing', 'generating', 'validating', 'complete', 'error'];
  const stepIdx = order.indexOf(stepKey);
  const currentIdx = order.indexOf(currentStatus);

  if (currentStatus === 'error') {
    if (stepIdx <= currentIdx) return 'error';
    return 'pending';
  }
  if (currentStatus === 'complete') return 'done';
  if (stepIdx < currentIdx) return 'done';
  if (stepIdx === currentIdx) return 'active';
  return 'pending';
}

export default function PipelineStatus({ status, pipelineStep, error }) {
  if (!status || status === 'idle') return null;

  const isActive = ['queued', 'analyzing', 'generating', 'validating'].includes(status);

  return (
    <div data-testid="pipeline-status" className="w-full bg-[#111111] border border-[#2A2A2A] p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-widest text-[#FF4400]">
          Pipeline
        </span>
        {status === 'complete' && (
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#00FF66]">
            Complete
          </span>
        )}
        {status === 'error' && (
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#FF0033]">
            Failed
          </span>
        )}
      </div>

      {/* Progress Bar */}
      {isActive && (
        <div className="h-[2px] w-full bg-[#2A2A2A] overflow-hidden">
          <div className="h-full bg-[#FF4400] pipeline-loader-bar" />
        </div>
      )}

      {/* Steps */}
      <div className="flex flex-col gap-2">
        {steps.map((step) => {
          const state = getStepState(step.key, status);
          return (
            <div key={step.key} className="flex items-center gap-3">
              {state === 'done' && <CheckCircle2 size={14} className="text-[#00FF66] shrink-0" />}
              {state === 'active' && <Loader2 size={14} className="text-[#FF4400] animate-spin shrink-0" />}
              {state === 'pending' && <Clock size={14} className="text-[#555555] shrink-0" />}
              {state === 'error' && <XCircle size={14} className="text-[#FF0033] shrink-0" />}
              <span className={`font-mono text-xs ${
                state === 'done' ? 'text-[#FAFAFA]' :
                state === 'active' ? 'text-[#FF4400]' :
                state === 'error' ? 'text-[#FF0033]' :
                'text-[#555555]'
              }`}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Current Step Text */}
      {pipelineStep && isActive && (
        <span className="font-mono text-[10px] text-[#888888] uppercase tracking-wider">
          {pipelineStep}
        </span>
      )}

      {/* Error Message */}
      {error && (
        <div className="mt-1 p-3 bg-[#0A0A0A] border border-[#FF0033]/30">
          <span className="font-mono text-xs text-[#FF0033] break-words">{error}</span>
        </div>
      )}
    </div>
  );
}
