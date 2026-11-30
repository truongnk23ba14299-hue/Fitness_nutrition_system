import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, Image as ImageIcon, X, CheckCircle2, RefreshCw, Link as LinkIcon, Camera } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { optimizeImageUrl } from '../../utils/imageUtils';

/**
 * Modern Image Upload Component
 * Allows users to upload directly from computer or mobile photo library/camera,
 * with automatic client-side resizing (via Canvas) to produce lightweight, crisp base64 data URLs.
 * Also provides an optional URL input mode for maximum flexibility.
 */
export const ImageUpload = ({
  label = 'Upload image',
  value = '',
  onChange = () => {},
  helperText = 'Choose an image from your device (computer or phone gallery)',
  shape = 'rect', // 'rect' | 'circle'
  aspectRatio = 'aspect-video', // 'aspect-video' | 'aspect-square' | 'aspect-auto'
  maxDimension = 1200,
  quality = 0.85,
  className = '',
}) => {
  const fileInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    setPreviewError(false);
  }, [value]);

  // Handle resize via HTML5 Canvas & upload to Backend /api/files/upload
  const uploadBlob = async (blob, originalFile) => {
    try {
      const formData = new FormData();
      const uploadName = originalFile?.name || 'upload.jpg';
      formData.append('file', blob || originalFile, uploadName);
      const res = await api.post('/api/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const fileUrl = res?.data?.fileUrl;
      if (!fileUrl) {
        throw new Error('The server didn’t return an image URL.');
      }
      onChange(fileUrl);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Image upload failed.'));
    } finally {
      setIsProcessing(false);
    }
  };

  const processFile = (file) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Choose a valid image file (PNG, JPG, WEBP, GIF).');
      return;
    }

    setErrorMsg('');
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (readerEvent) => {
      const img = new Image();
      img.onload = () => {
        try {
          // Calculate resized dimensions while preserving aspect ratio
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          canvas.toBlob(
            (blob) => {
              uploadBlob(blob, file);
            },
            outputType,
            quality
          );
        } catch (err) {
          uploadBlob(null, file);
        }
      };

      img.onerror = () => {
        setErrorMsg('This image can’t be read. Try another one.');
        setIsProcessing(false);
      };

      img.src = readerEvent.target.result;
    };

    reader.onerror = () => {
      setErrorMsg('Couldn’t read the file.');
      setIsProcessing(false);
    };

    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleClear = () => {
    onChange('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const hasImage = Boolean(value && typeof value === 'string' && value.trim().length > 0);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {/* Label & Toggle between Upload and URL */}
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setShowUrlInput(!showUrlInput)}
          className="text-xs font-semibold text-brand-700 hover:text-brand-700 flex items-center gap-1 transition-colors cursor-pointer"
        >
          <LinkIcon className="w-3 h-3" />
          {showUrlInput ? 'Upload a file' : 'Enter image URL'}
        </button>
      </div>

      {/* Hidden native file input - supports camera/photo library on mobile */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/jpg, image/webp, image/gif"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* 1. Direct URL Input Mode (if toggled) */}
      {showUrlInput && (
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Paste an image link https://..."
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 transition-all"
          />
          {hasImage && (
            <button
              type="button"
              onClick={handleClear}
              className="p-2.5 text-zinc-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-zinc-200 transition-colors"
              title="Remove image"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* 2. File Upload Dropzone & Preview Container */}
      {!hasImage ? (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all select-none ${
            dragActive
              ? 'border-brand-500 bg-green-50/60 scale-[1.01]'
              : 'border-zinc-300 hover:border-brand-500 hover:bg-green-50/20 bg-zinc-50/60'
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="w-12 h-12 rounded-2xl bg-white border border-zinc-200/80 shadow-2xs flex items-center justify-center text-brand-600">
              {isProcessing ? (
                <RefreshCw className="w-6 h-6 animate-spin text-brand-600" />
              ) : (
                <UploadCloud className="w-6 h-6" />
              )}
            </div>

            <div>
              <p className="text-xs font-bold text-zinc-900 flex items-center justify-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-brand-600" />
                <span>Click to choose an image from your computer or phone</span>
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">
                Drag and drop a file here • PNG, JPG, WEBP, GIF
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Image Preview Box */
        <div className="p-3 bg-zinc-50 rounded-2xl border border-zinc-200/80 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`relative overflow-hidden bg-white border border-zinc-200 shadow-2xs shrink-0 ${
                shape === 'circle' ? 'w-16 h-16 rounded-full' : 'w-20 h-16 rounded-xl'
              }`}
            >
              {previewError ? (
                shape === 'circle' ? (
                  <div className="w-full h-full flex items-center justify-center bg-zinc-100 text-zinc-400">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                ) : (
                  <img
                    src="https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800"
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                )
              ) : (
                <img
                  src={optimizeImageUrl(value)}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={() => setPreviewError(true)}
                />
              )}
            </div>

            <div className="truncate">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full border border-green-200 mb-1">
                <CheckCircle2 className="w-3 h-3" /> Image selected
              </span>
              <p className="text-xs font-semibold text-zinc-700 truncate max-w-[200px] sm:max-w-xs">
                {value.startsWith('data:') ? 'Image uploaded from device (Data URL)' : value}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 text-xs font-bold text-zinc-700 bg-white hover:bg-zinc-100 rounded-xl border border-zinc-200 shadow-2xs transition-colors flex items-center gap-1 cursor-pointer"
              title="Choose another image from your computer or phone"
            >
              <RefreshCw className="w-3.5 h-3.5 text-brand-600" />
              <span className="hidden sm:inline">Change image</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="p-1.5 text-zinc-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-zinc-200 transition-colors cursor-pointer"
              title="Remove image"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs font-medium text-rose-700 mt-1">{errorMsg}</p>
      )}

      {helperText && !errorMsg && (
        <p className="text-xs text-zinc-500 mt-0.5">{helperText}</p>
      )}
    </div>
  );
};

export default ImageUpload;
