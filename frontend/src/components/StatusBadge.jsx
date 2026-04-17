import { CheckCircle, XCircle, Warning, Info } from "@phosphor-icons/react";

export function VerdictBadge({ passed, testId = "verdict-badge" }) {
    return (
        <span
            data-testid={testId}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm font-mono text-xs border ${
                passed
                    ? "text-brand-pass border-brand-pass/30 bg-brand-pass/10"
                    : "text-brand-fail border-brand-fail/30 bg-brand-fail/10"
            }`}
        >
            {passed ? (
                <CheckCircle size={12} weight="fill" />
            ) : (
                <XCircle size={12} weight="fill" />
            )}
            {passed ? "PASS" : "FAIL"}
        </span>
    );
}

const SEVERITY_STYLE = {
    critical: "text-brand-fail border-brand-fail/30 bg-brand-fail/10",
    major: "text-brand-warn border-brand-warn/30 bg-brand-warn/10",
    minor: "text-[#58a6ff] border-[#58a6ff]/30 bg-[#58a6ff]/10",
    info: "text-muted-foreground border-[#262626] bg-[#141414]",
};

export function SeverityBadge({ severity }) {
    const Icon =
        severity === "critical" ? XCircle : severity === "major" ? Warning : Info;
    return (
        <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-mono text-[10px] uppercase tracking-wider border ${SEVERITY_STYLE[severity]}`}
        >
            <Icon size={10} weight="fill" />
            {severity}
        </span>
    );
}
