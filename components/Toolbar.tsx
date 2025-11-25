
import React from 'react';
import { Square, Circle, Brush, Wand2, MousePointer2, Eraser, Undo2, Redo2 } from 'lucide-react';
import { EditorTool } from '../types';

interface ToolbarProps {
  currentTool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  brushSize: number;
  onBrushSizeChange: (size: number) => void;
  onClearMask: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const Toolbar: React.FC<ToolbarProps> = ({
  currentTool,
  onToolChange,
  brushSize,
  onBrushSizeChange,
  onClearMask,
  onUndo,
  onRedo,
  canUndo,
  canRedo
}) => {

  const tools = [
    { id: EditorTool.SELECT, icon: MousePointer2, label: 'Move' },
    { id: EditorTool.BOX_SELECT, icon: Square, label: 'Box Select' },
    { id: EditorTool.CIRCLE_SELECT, icon: Circle, label: 'Circle Select' },
    { id: EditorTool.BRUSH_MASK, icon: Brush, label: 'Mask Brush' },
    { id: EditorTool.ERASER, icon: Eraser, label: 'Eraser' },
    { id: EditorTool.MAGIC_WAND, icon: Wand2, label: 'Auto Select' },
  ];

  return (
    <div className="flex flex-col gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200 h-full min-w-[80px] items-center overflow-y-auto">
      <div className="flex gap-2 w-full justify-center pb-4 border-b border-slate-200">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={`p-2 rounded-lg transition-colors ${canUndo ? 'hover:bg-slate-100 text-slate-600' : 'text-slate-300 cursor-not-allowed'
            }`}
          title="Undo"
        >
          <Undo2 size={20} />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={`p-2 rounded-lg transition-colors ${canRedo ? 'hover:bg-slate-100 text-slate-600' : 'text-slate-300 cursor-not-allowed'
            }`}
          title="Redo"
        >
          <Redo2 size={20} />
        </button>
      </div>

      <div className="space-y-2 w-full">
        {tools.map((tool) => (
          <button
            key={tool.id}
            onClick={() => onToolChange(tool.id)}
            className={`w-full p-3 rounded-lg flex flex-col items-center justify-center gap-1 transition-all ${currentTool === tool.id
              ? 'bg-blue-100 text-blue-600 ring-2 ring-blue-500'
              : 'hover:bg-slate-100 text-slate-600'
              }`}
            title={tool.label}
          >
            <tool.icon size={24} />
            <span className="text-[10px] font-medium">{tool.label}</span>
          </button>
        ))}
      </div>

      {(currentTool === EditorTool.BRUSH_MASK || currentTool === EditorTool.ERASER) && (
        <div className="w-full pt-4 border-t border-slate-200">
          <label className="text-xs font-semibold text-slate-500 mb-2 block text-center">
            {currentTool === EditorTool.ERASER ? 'Eraser Size' : 'Brush Size'}
          </label>
          <input
            type="range"
            min="5"
            max="100"
            value={brushSize}
            onChange={(e) => onBrushSizeChange(Number(e.target.value))}
            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-center text-xs text-slate-400 mt-1">{brushSize}px</div>

          {currentTool === EditorTool.ERASER && (
            <button
              onClick={onClearMask}
              className="w-full mt-3 py-2 px-3 bg-red-50 text-red-600 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors flex items-center justify-center gap-1 border border-red-100"
            >
              Clear All
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default Toolbar;
