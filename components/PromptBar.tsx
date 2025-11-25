import React, { useState } from 'react';
import { Sparkles, Loader2, ImagePlus } from 'lucide-react';

interface PromptBarProps {
  onGenerate: (prompt: string) => void;
  isGenerating: boolean;
  onImageUpload: (file: File) => void;
  hasImage: boolean;
}

const PromptBar: React.FC<PromptBarProps> = ({ onGenerate, isGenerating, onImageUpload, hasImage }) => {
  const [prompt, setPrompt] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim()) {
      onGenerate(prompt);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImageUpload(e.target.files[0]);
    }
  };

  return (
    <div className="w-full bg-white border-t border-slate-200 p-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-10">
      <div className="max-w-5xl mx-auto flex gap-4 items-center">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/*"
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex-shrink-0 p-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 transition-colors flex items-center gap-2 font-medium"
        >
          <ImagePlus size={20} />
          {hasImage ? 'Change Image' : 'Upload Image'}
        </button>

        <form onSubmit={handleSubmit} className="flex-1 flex gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={hasImage ? "Describe how to edit the selection..." : "Describe an image to generate..."}
            className="flex-1 p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all shadow-sm"
          />
          <button
            type="submit"
            disabled={!prompt.trim() || isGenerating}
            className={`px-6 py-3 rounded-lg font-bold text-white flex items-center gap-2 transition-all shadow-md ${
              !prompt.trim() || isGenerating
                ? 'bg-slate-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95'
            }`}
          >
            {isGenerating ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                Thinking...
              </>
            ) : (
              <>
                <Sparkles size={20} />
                Generate
              </>
            )}
          </button>
        </form>
      </div>
      <div className="max-w-5xl mx-auto mt-2 text-xs text-slate-500 px-1">
        Model: <span className="font-semibold text-slate-700">Banana Pro (Gemini 3 Pro Image)</span> • {hasImage ? "Mode: Image Editing" : "Mode: Text-to-Image"}
      </div>
    </div>
  );
};

export default PromptBar;