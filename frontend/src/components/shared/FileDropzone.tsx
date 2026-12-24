import { useRef, useState, type DragEvent } from 'react';
import { FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FileDropzoneProps {
  id?: string;
  accept?: string;
  onFileSelect: (file: File) => void;
  fileName?: string | null;
  onClear?: () => void;
  title?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function FileDropzone({
  id,
  accept,
  onFileSelect,
  fileName,
  onClear,
  title = 'Drag & drop file here, or click to browse',
  description = 'Supports .csv files',
  disabled = false,
  className,
}: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: FileList | null) => {
    if (disabled || !files || files.length === 0) return;
    const file = files[0];
    if (file) {
      onFileSelect(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/20',
        isDragging
          ? 'border-indigo-500 bg-indigo-50/70'
          : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/30',
        disabled && 'cursor-not-allowed opacity-60',
        className
      )}
    >
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {fileName ? (
        <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 shadow-sm">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <div className="min-w-0 text-left">
            <p className="max-w-[260px] truncate text-xs font-semibold text-slate-800">{fileName}</p>
            <p className="text-[11px] text-slate-400">Drop another file or click to replace</p>
          </div>
          {onClear ? (
            <button
              type="button"
              aria-label="Remove selected file"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div
            className={cn(
              'mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl transition-colors',
              isDragging
                ? 'bg-indigo-100 text-indigo-600'
                : 'bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/70 group-hover:text-indigo-600'
            )}
          >
            <UploadCloud className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold text-slate-700">{title}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">{description}</p>
        </>
      )}
    </div>
  );
}
