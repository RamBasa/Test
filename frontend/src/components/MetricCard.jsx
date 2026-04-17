export default function MetricCard({ label, value, hint, accent = "neutral", testId }) {
    const accentClass =
        accent === "good"
            ? "text-brand-pass"
            : accent === "bad"
            ? "text-brand-fail"
            : accent === "warn"
            ? "text-brand-warn"
            : "text-foreground";
    return (
        <div
            data-testid={testId}
            className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-4"
        >
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {label}
            </div>
            <div
                className={`font-mono text-2xl font-semibold mt-1 tracking-tight ${accentClass}`}
            >
                {value}
            </div>
            {hint && (
                <div className="font-mono text-[10px] text-muted-foreground mt-1">
                    {hint}
                </div>
            )}
        </div>
    );
}
