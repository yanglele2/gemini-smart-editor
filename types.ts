
export enum EditorTool {
  SELECT = 'SELECT',
  BOX_SELECT = 'BOX_SELECT',
  CIRCLE_SELECT = 'CIRCLE_SELECT',
  BRUSH_MASK = 'BRUSH_MASK',
  MAGIC_WAND = 'MAGIC_WAND',
  ERASER = 'ERASER',
}

export interface Point {
  x: number;
  y: number;
}

export interface SelectionShape {
  type: 'rect' | 'circle';
  start: Point;
  end: Point;
}

export interface GeneratedImage {
  url: string;
  prompt: string;
}

export interface CanvasEditorRef {
  getMaskedImage: (imageFile: File) => Promise<{ blob: Blob; width: number; height: number; aspectRatio: string }>;
  clearMask: () => void;
  undo: () => void;
  redo: () => void;
}

// Window interface extension for AI Studio API key selection
declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    aistudio?: AIStudio;
  }

  namespace NodeJS {
    interface ProcessEnv {
      API_KEY: string | undefined;
      [key: string]: string | undefined;
    }
  }
}
