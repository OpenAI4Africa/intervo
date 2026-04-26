'use client';

import React, { useMemo, useState, useRef } from 'react';
import mammoth from 'mammoth';
import type { CvContext } from '@/types';

interface Props {
  onClose: () => void;
  onConfirm: (cv: CvContext) => void;
}

const CvUploadModal: React.FC<Props> = ({ onClose, onConfirm }) => {
  const [file, setFile] = useState<File | null>(null);
  const [instructions, setInstructions] = useState('');
  const [isReading, setIsReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_BYTES = 5 * 1024 * 1024; // 5MB.
  const MAX_TEXT_CHARS = 25_000; // Keep prompts sane and fast.

  const fileExt = useMemo(() => (file?.name.toLowerCase().split('.').pop() || ''), [file]);

  const isValidFile = useMemo(() => {
    if (!file) return false;
    const typeOk =
      file.type === 'application/pdf' ||
      file.type.startsWith('image/') ||
      file.type === 'text/plain' ||
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    // Some browsers return an empty type; fall back to extension check.
    const extOk = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'heic', 'txt', 'docx'].includes(fileExt);
    const sizeOk = file.size <= MAX_BYTES;
    return (typeOk || extOk) && sizeOk;
  }, [file, fileExt]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const next = e.target.files[0];
      setFile(next);
      setError(null);
      if (next.size > MAX_BYTES) {
        setError('File is too large. Please upload a CV under 5MB.');
      } else if (
        !(
          next.type === 'application/pdf' ||
          next.type.startsWith('image/') ||
          next.type === 'text/plain' ||
          next.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) &&
        !/\.(pdf|docx|txt|png|jpe?g|webp|gif|heic)$/i.test(next.name)
      ) {
        setError('Unsupported file type. Please upload a PDF, DOCX, TXT, or image.');
      }
    }
  };

  const handleProcess = async () => {
    if (!file) return;
    if (!isValidFile) return;
    setIsReading(true);
    setError(null);

    try {
      const ext = fileExt;
      const mimeType = file.type || (ext === 'txt' ? 'text/plain' : ext === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/octet-stream');
      const base: Omit<CvContext, 'mimeType' | 'instructions'> = { fileName: file.name };
      const trimmedInstructions = instructions.trim();

      // TXT: read as text.
      if (mimeType === 'text/plain' || ext === 'txt') {
        const text = await file.text();
        const resumeText = text.replace(/\r\n/g, '\n').trim().slice(0, MAX_TEXT_CHARS);
        if (!resumeText) {
          setError('That .txt file looks empty. Please upload a CV with content.');
          return;
        }
        onConfirm({ ...base, mimeType: 'text/plain', instructions: trimmedInstructions, resumeText });
        return;
      }

      // DOCX: extract raw text client-side.
      if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === 'docx') {
        const arrayBuffer = await file.arrayBuffer();
        const { value } = await mammoth.extractRawText({ arrayBuffer });
        const resumeText = (value || '').replace(/\r\n/g, '\n').trim().slice(0, MAX_TEXT_CHARS);
        if (!resumeText) {
          setError('Could not extract text from this DOCX. Try exporting to PDF, or a different DOCX.');
          return;
        }
        onConfirm({ ...base, mimeType: 'text/plain', instructions: trimmedInstructions, resumeText });
        return;
      }

      // PDF + images: keep using base64 inlineData.
      const reader = new FileReader();
      const base64Data: string = await new Promise((resolve, reject) => {
        reader.onerror = () => reject(new Error('Could not read the file'));
        reader.onload = (e) => {
          const result = e.target?.result as string;
          const b64 = typeof result === 'string' && result.includes(',') ? result.split(',')[1] : '';
          resolve(b64);
        };
        reader.readAsDataURL(file);
      });

      if (!base64Data) {
        setError('Could not process file content. Please try a different file.');
        return;
      }

      onConfirm({ ...base, mimeType, instructions: trimmedInstructions, fileData: base64Data });
    } catch (e) {
      setError('Could not read this file. Please try a different format (PDF recommended).');
    } finally {
      setIsReading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-xl animate-fade-in p-4">
      <div className="w-full max-w-lg bg-[#0f0f0f] border border-white/10 rounded-3xl shadow-2xl overflow-hidden animate-slide-up-fade">
        
        {/* Header */}
        <div className="p-6 border-b border-white/5 flex justify-between items-center">
          <h2 className="text-xl font-accent font-medium text-white">Interview Setup</h2>
          <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="p-6 space-y-6">
          
          {/* File Upload Area */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            className={`
              relative border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all group
              ${file ? (error ? 'border-white/15 bg-white/5' : 'border-white/30 bg-white/5') : 'border-white/10 hover:border-white/30 hover:bg-white/5'}
            `}
          >
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileChange} 
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
              className="hidden" 
            />
            
            {file ? (
              <div className="flex flex-col items-center animate-fade-in">
                 <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-white mb-3">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                 </div>
                 <span className="text-white font-medium">{file.name}</span>
                 <span className="text-xs text-white/40 mt-1">Click to replace</span>
                 <span className="text-[10px] text-white/30 mt-1">{Math.round(file.size / 1024)} KB</span>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/40 group-hover:text-white group-hover:scale-110 transition-all mb-3">
                   <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                </div>
                <span className="text-white/80 font-medium">Upload CV / Resume</span>
                <span className="text-xs text-white/40 mt-2">PDF, DOCX, TXT, or Image (Max 5MB)</span>
              </div>
            )}
          </div>

          {/* Error */}
          {error && (
            <div className="text-xs text-white/60 bg-white/5 border border-white/10 rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          {/* Instructions Input */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-white/60 uppercase tracking-wider">Session Focus</label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="E.g., Focus on my leadership experience in my last role..."
              className="w-full h-24 bg-white/5 border border-white/10 rounded-xl p-4 text-white placeholder:text-white/20 focus:outline-none focus:border-white/30 resize-none text-sm"
            />
            <div className="text-[10px] text-white/30">
              Optional. Keep it short and specific.
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-white/5 bg-white/[0.02]">
           <button
             onClick={handleProcess}
             disabled={!file || isReading || !!error || !isValidFile}
             className={`
               w-full py-3.5 rounded-xl font-semibold tracking-wide flex items-center justify-center gap-2
               transition-all duration-300
               ${(!file || !!error || !isValidFile)
                 ? 'bg-white/5 text-white/20 cursor-not-allowed' 
                 : 'bg-white text-black hover:bg-neutral-100 shadow-[0_0_20px_-5px_rgba(255,255,255,0.3)]'}
             `}
           >
             {isReading ? (
               <>
                 <svg className="animate-spin h-4 w-4 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                 <span>Processing File...</span>
               </>
             ) : (
               <>
                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                 <span>Index & Start Session</span>
               </>
             )}
           </button>
        </div>

      </div>
    </div>
  );
};

export default CvUploadModal;
