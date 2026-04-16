import { useState, useCallback, useRef } from 'react';
import { UploadCloud, ImagePlus, X } from 'lucide-react';

export default function DropZone({ onUpload, isProcessing }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [preview, setPreview] = useState(null);
  const fileInputRef = useRef(null);

  const handleFile = useCallback((file) => {
    if (!file) return;
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/bmp'];
    if (!validTypes.includes(file.type)) {
      alert('Unsupported file type. Use PNG, JPEG, GIF, or WebP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(file);
    onUpload(file);
  }, [onUpload]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    handleFile(file);
  }, [handleFile]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleClick = () => {
    if (!isProcessing) fileInputRef.current?.click();
  };

  const handleFileInput = (e) => {
    const file = e.target.files[0];
    handleFile(file);
  };

  const clearPreview = (e) => {
    e.stopPropagation();
    setPreview(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <ImagePlus size={14} className="text-[#FF4400]" />
        <span className="font-mono text-xs uppercase tracking-widest text-[#888888]">
          Upload Image
        </span>
      </div>

      {/* Drop Zone */}
      <div
        data-testid="upload-dropzone"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
        className={`w-full min-h-[180px] border-2 border-dashed bg-[#0A0A0A] flex flex-col items-center justify-center cursor-pointer p-6 gap-3 group transition-colors ${
          isDragOver ? 'border-[#FF4400] bg-[rgba(255,68,0,0.05)]' : 'border-[#2A2A2A] hover:border-[#FF4400]'
        } ${isProcessing ? 'opacity-50 pointer-events-none' : ''}`}
      >
        <UploadCloud
          size={28}
          className={`${isDragOver ? 'text-[#FF4400]' : 'text-[#888888] group-hover:text-[#FF4400]'}`}
        />
        <span className="font-mono text-xs text-[#888888] text-center">
          {isDragOver ? 'Drop image here' : 'Drag & drop or click to upload'}
        </span>
        <span className="font-mono text-[10px] text-[#555555]">
          PNG, JPEG, GIF, WebP (max 10MB)
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileInput}
          className="hidden"
          data-testid="file-input"
        />
      </div>

      {/* Image Preview */}
      {preview && (
        <div data-testid="image-preview" className="relative w-full border border-[#2A2A2A] bg-[#0A0A0A]">
          <button
            onClick={clearPreview}
            className="absolute top-2 right-2 bg-[#050505] border border-[#2A2A2A] p-1 hover:border-[#FF4400] z-10"
            data-testid="clear-preview-btn"
          >
            <X size={12} className="text-[#888888]" />
          </button>
          <img
            src={preview}
            alt="Uploaded preview"
            className="w-full h-auto max-h-[300px] object-contain p-2"
          />
        </div>
      )}
    </div>
  );
}
