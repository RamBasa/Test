import { useRef, useState } from "react";
import { UploadSimple, X, File as FileIcon } from "@phosphor-icons/react";

export default function UploadZone({
    label,
    testId = "upload-zone",
    accept = "*",
    file,
    onFile,
    hint,
}) {
    const inputRef = useRef(null);
    const [dragOver, setDragOver] = useState(false);

    const handleFiles = (list) => {
        if (list && list.length > 0) onFile(list[0]);
    };

    const onDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
    };

    return (
        <div>
            <div className="flex items-center justify-between mb-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {label}
                </div>
                {file && (
                    <button
                        data-testid={`${testId}-clear`}
                        onClick={() => onFile(null)}
                        className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground flex items-center gap-1"
                    >
                        <X size={12} /> clear
                    </button>
                )}
            </div>
            <div
                data-testid={testId}
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                className={`cursor-pointer rounded-md border border-dashed transition-colors p-6 flex flex-col items-center justify-center text-center min-h-[160px] ${
                    dragOver
                        ? "border-[#007AFF] bg-[#0a1420]"
                        : "border-[#262626] bg-[#0a0a0a] hover:border-[#3f3f46] hover:bg-[#0f0f0f]"
                }`}
            >
                <input
                    ref={inputRef}
                    type="file"
                    accept={accept}
                    className="hidden"
                    onChange={(e) => handleFiles(e.target.files)}
                    data-testid={`${testId}-input`}
                />
                {file ? (
                    <div className="flex flex-col items-center gap-2">
                        <FileIcon size={28} weight="duotone" className="text-[#007AFF]" />
                        <div className="font-mono text-xs break-all max-w-full">
                            {file.name}
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">
                            {(file.size / 1024).toFixed(1)} KB
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col items-center gap-2">
                        <UploadSimple size={28} weight="regular" className="text-muted-foreground" />
                        <div className="text-sm">
                            <span className="font-medium">Drop file</span>{" "}
                            <span className="text-muted-foreground">
                                or click to browse
                            </span>
                        </div>
                        {hint && (
                            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                {hint}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
