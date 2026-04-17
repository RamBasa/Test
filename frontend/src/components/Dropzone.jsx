import React from "react";
import { useDropzone } from "react-dropzone";
import { CloudUpload, Xmark } from "iconoir-react";

/**
 * Dropzone - Swiss Brutalist. Accepts file types via `accept` map.
 */
export default function Dropzone({
  accept,
  maxSize,
  onFile,
  file,
  label = "Drop file here",
  hint,
  testId = "upload-dropzone",
}) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept,
    maxFiles: 1,
    maxSize,
    multiple: false,
    onDrop: (files) => files.length && onFile(files[0]),
  });

  if (file) {
    return (
      <div
        className={`ck-dropzone ${isDragActive ? "active" : ""}`}
        data-testid={`${testId}-filled`}
      >
        <div className="flex items-center justify-between w-full gap-3">
          <div className="flex flex-col items-start text-left min-w-0">
            <span className="overline">Source</span>
            <span
              className="font-bold truncate max-w-[260px] text-[15px]"
              title={file.name}
            >
              {file.name}
            </span>
            <span className="mono text-xs text-[var(--text-secondary)] mt-1">
              {(file.size / 1024).toFixed(1)} KB
            </span>
          </div>
          <button
            type="button"
            className="ck-btn secondary"
            onClick={(e) => {
              e.stopPropagation();
              onFile(null);
            }}
            data-testid="clear-file-btn"
          >
            <Xmark width={14} height={14} strokeWidth={2} />
            CLEAR
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={`ck-dropzone ${isDragActive ? "active" : ""}`}
      data-testid={testId}
    >
      <input {...getInputProps()} data-testid={`${testId}-input`} />
      <div className="flex flex-col items-center gap-3">
        <div className="border border-[var(--text-primary)] p-3 bg-white">
          <CloudUpload width={28} height={28} strokeWidth={1.5} />
        </div>
        <div className="overline">{label}</div>
        <div className="text-sm text-[var(--text-secondary)] max-w-xs">
          {hint || "Drag & drop a file, or click to browse."}
        </div>
      </div>
    </div>
  );
}
