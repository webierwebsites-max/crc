import React, { useState, useRef, type DragEvent, type ChangeEvent } from 'react';
import { UploadCloud, Trash2, CheckCircle2, Loader2, Edit3, ArrowUpRight } from 'lucide-react';
import { uploadImageApi } from '../services/adminApi';

interface ImageDropzoneProps {
  value?: string;
  onChange: (url: string) => void;
  category?: string;
  label?: string;
  helperText?: string;
}

export const ImageDropzone: React.FC<ImageDropzoneProps> = ({
  value = '',
  onChange,
  category = 'general',
  label,
  helperText = 'Drag and drop an image here, or click to browse. Automatically compressed to high-performance WebP.',
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStats, setUploadStats] = useState<{ original: number; compressed: number; percent: number } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  const handleUploadFile = async (file: File) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (PNG, JPG, WEBP, SVG, etc.).');
      return;
    }

    setErrorMessage(null);
    setIsUploading(true);
    setUploadStats(null);

    try {
      const result = await uploadImageApi(file, value, category);

      if (result.success && result.url) {
        onChange(result.url);
        if (result.originalSize && result.compressedSize) {
          setUploadStats({
            original: result.originalSize,
            compressed: result.compressedSize,
            percent: result.savedPercent || Math.round(((result.originalSize - result.compressedSize) / result.originalSize) * 100),
          });
        }
      } else {
        setErrorMessage(result.error || 'Failed to upload and compress image.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Upload failed. Please check backend connection.');
    } finally {
      setIsUploading(false);
    }
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUploadFile(e.dataTransfer.files[0]);
    }
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleUploadFile(e.target.files[0]);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setUploadStats(null);
  };

  return (
    <div style={{ marginBottom: '1.25rem' }}>
      {label && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
          <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1E293B' }}>{label}</label>
          <button
            type="button"
            onClick={() => setManualMode(!manualMode)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#64748B',
              fontSize: '0.74rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              fontWeight: 500,
            }}
          >
            <Edit3 size={12} />
            {manualMode ? 'Switch to Dropzone' : 'Direct URL'}
          </button>
        </div>
      )}

      {manualMode ? (
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/images/... or https://..."
            style={{
              flex: 1,
              padding: '0.65rem 0.85rem',
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '6px',
              color: '#0F172A',
              fontSize: '0.85rem',
              outline: 'none',
            }}
          />
          {value && (
            <button
              type="button"
              onClick={handleClear}
              style={{
                background: '#FEE2E2',
                border: '1px solid #FECACA',
                color: '#DC2626',
                padding: '0 0.8rem',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
              title="Clear Image"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      ) : (
        <div
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            position: 'relative',
            border: isDragging ? '2px dashed #AA2E1F' : '1.5px dashed #CBD5E1',
            borderRadius: '10px',
            background: isDragging ? '#FEF2F2' : '#F8FAFC',
            padding: value ? '0.85rem 1rem' : '1.75rem 1.25rem',
            textAlign: 'center',
            cursor: isUploading ? 'wait' : 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={onFileChange}
            style={{ display: 'none' }}
            disabled={isUploading}
          />

          {isUploading ? (
            <div style={{ padding: '1.5rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem' }}>
              <Loader2 size={32} className="spin-animate" style={{ color: '#AA2E1F' }} />
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0F172A' }}>Compressing &amp; Optimizing Image...</div>
              <div style={{ fontSize: '0.78rem', color: '#64748B' }}>Converting to high-performance WebP</div>
            </div>
          ) : value ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', textAlign: 'left' }}>
              <div
                style={{
                  width: '96px',
                  height: '68px',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  background: '#F1F5F9',
                  border: '1px solid #E2E8F0',
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <img
                  src={value}
                  alt="Preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {value.split('/').pop() || 'Current Image'}
                  </span>
                  {value.startsWith('/uploads/') && (
                    <span style={{ fontSize: '0.65rem', background: '#FEE2E2', color: '#991B1B', border: '1px solid #FECACA', padding: '0.12rem 0.45rem', borderRadius: '4px', fontWeight: 700 }}>
                      WEBP
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '0.76rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span>Drop new image to replace</span>
                  <span>&bull;</span>
                  <a
                    href={value}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    style={{ color: '#2563EB', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: '0.15rem' }}
                  >
                    View <ArrowUpRight size={11} />
                  </a>
                </div>

                {uploadStats && (
                  <div style={{ marginTop: '0.4rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.74rem', color: '#166534', background: '#DCFCE7', border: '1px solid #BBF7D0', padding: '0.15rem 0.55rem', borderRadius: '4px', fontWeight: 500 }}>
                    <CheckCircle2 size={12} />
                    <span>
                      Compressed: {formatBytes(uploadStats.original)} &rarr; {formatBytes(uploadStats.compressed)} (-{uploadStats.percent}%)
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleClear}
                style={{
                  background: '#FEE2E2',
                  border: '1px solid #FECACA',
                  color: '#DC2626',
                  padding: '0.55rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background 150ms ease',
                }}
                title="Remove image"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: '#FEE2E2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#AA2E1F',
                  marginBottom: '0.15rem',
                }}
              >
                <UploadCloud size={22} />
              </div>
              <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0F172A' }}>
                Drag &amp; drop image here, or <span style={{ color: '#AA2E1F', textDecoration: 'underline' }}>browse</span>
              </div>
              <div style={{ fontSize: '0.76rem', color: '#64748B', maxWidth: '360px' }}>
                PNG, JPG, WEBP, or SVG up to 25MB. Auto-converts to high-performance WebP.
              </div>
            </div>
          )}
        </div>
      )}

      {errorMessage && (
        <div style={{ color: '#DC2626', fontSize: '0.76rem', marginTop: '0.35rem', fontWeight: 500 }}>
          {errorMessage}
        </div>
      )}
      {!errorMessage && helperText && !uploadStats && (
        <div style={{ color: '#64748B', fontSize: '0.74rem', marginTop: '0.35rem' }}>
          {helperText}
        </div>
      )}
    </div>
  );
};
