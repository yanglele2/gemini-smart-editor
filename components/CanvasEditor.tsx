
import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import { EditorTool, Point, CanvasEditorRef } from '../types';
import {
  getCanvasCoordinates,
  drawRect,
  drawCircle,
  floodFill,
  getBestFitDimensions
} from '../utils/imageUtils';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  SELECTION_STROKE_COLOR,
  SELECTION_FILL_COLOR,
  MAGIC_WAND_TOLERANCE
} from '../constants';

interface CanvasEditorProps {
  image: HTMLImageElement | null;
  currentTool: EditorTool;
  brushSize: number;
}

const CanvasEditor = forwardRef<CanvasEditorRef, CanvasEditorProps>(({
  image,
  currentTool,
  brushSize
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null); // Separate canvas for the mask
  const overlayRef = useRef<HTMLCanvasElement>(null); // For drawing UI elements like current box/circle outline

  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<Point | null>(null);

  // Helper to calculate where the image is drawn on the SCREEN canvas (800x600)
  const getScreenImageRect = () => {
    if (!image || !canvasRef.current) return null;
    const canvas = canvasRef.current;
    // "Contain" logic
    const scale = Math.min(canvas.width / image.width, canvas.height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    const x = (canvas.width / 2) - (w / 2);
    const y = (canvas.height / 2) - (h / 2);
    return { x, y, w, h, scale };
  };

  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyStep, setHistoryStep] = useState<number>(-1);

  // Helper to save current mask state to history
  const saveHistory = () => {
    if (!maskCanvasRef.current) return;
    const ctx = maskCanvasRef.current.getContext('2d');
    if (!ctx) return;

    const data = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // If we are in the middle of history (undid some steps), discard the future
    const newHistory = history.slice(0, historyStep + 1);
    newHistory.push(data);

    // Limit history size to prevent memory issues (e.g., 20 steps)
    if (newHistory.length > 20) {
      newHistory.shift();
    }

    setHistory(newHistory);
    setHistoryStep(newHistory.length - 1);
  };

  // Initialize history with blank state
  useEffect(() => {
    if (maskCanvasRef.current && historyStep === -1) {
      saveHistory();
    }
  }, []);

  const restoreHistory = (step: number) => {
    if (step < 0 || step >= history.length || !maskCanvasRef.current) return;

    const ctx = maskCanvasRef.current.getContext('2d');
    if (!ctx) return;

    ctx.putImageData(history[step], 0, 0);
    setHistoryStep(step);
  };

  useImperativeHandle(ref, () => ({
    getMaskedImage: async (imageFile: File): Promise<{ blob: Blob; width: number; height: number; aspectRatio: string }> => {
      return new Promise((resolve, reject) => {
        if (!maskCanvasRef.current) {
          reject(new Error("Mask canvas not initialized"));
          return;
        }

        const img = new Image();
        img.onload = () => {
          const dim = getBestFitDimensions(img.width, img.height);
          const canvas = document.createElement('canvas');
          canvas.width = dim.w;
          canvas.height = dim.h;
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            reject(new Error("Could not create context"));
            return;
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
          const targetW = img.width * scale;
          const targetH = img.height * scale;
          const targetX = (canvas.width - targetW) / 2;
          const targetY = (canvas.height - targetH) / 2;

          ctx.drawImage(img, targetX, targetY, targetW, targetH);

          const screenRect = getScreenImageRect();
          if (screenRect && maskCanvasRef.current) {
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = canvas.width;
            tempCanvas.height = canvas.height;
            const tempCtx = tempCanvas.getContext('2d');

            if (tempCtx) {
              tempCtx.imageSmoothingEnabled = false;
              tempCtx.drawImage(
                maskCanvasRef.current,
                screenRect.x, screenRect.y, screenRect.w, screenRect.h,
                targetX, targetY, targetW, targetH
              );

              const imageData = tempCtx.getImageData(0, 0, canvas.width, canvas.height);
              const data = imageData.data;
              for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] > 0) {
                  data[i + 3] = 255;
                }
              }
              tempCtx.putImageData(imageData, 0, 0);

              ctx.globalCompositeOperation = 'destination-out';
              ctx.drawImage(tempCanvas, 0, 0);
            }
          }

          canvas.toBlob((blob) => {
            if (blob) {
              resolve({
                blob,
                width: dim.w,
                height: dim.h,
                aspectRatio: dim.str
              });
            }
            else reject(new Error("Failed to create blob"));
          }, 'image/png');
        };
        img.onerror = reject;
        img.src = URL.createObjectURL(imageFile);
      });
    },
    clearMask: () => {
      if (maskCanvasRef.current) {
        const ctx = maskCanvasRef.current.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
          saveHistory(); // Save clear action
        }
      }
    },
    undo: () => {
      if (historyStep > 0) {
        restoreHistory(historyStep - 1);
      }
    },
    redo: () => {
      if (historyStep < history.length - 1) {
        restoreHistory(historyStep + 1);
      }
    }
  }));

  // Initialize canvases
  useEffect(() => {
    const initCanvas = (ref: React.RefObject<HTMLCanvasElement>) => {
      const canvas = ref.current;
      if (canvas) {
        canvas.width = CANVAS_WIDTH;
        canvas.height = CANVAS_HEIGHT;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
        }
      }
    };
    initCanvas(canvasRef);
    initCanvas(maskCanvasRef);
    initCanvas(overlayRef);
  }, []);

  // Render Image
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (image) {
        const rect = getScreenImageRect();
        if (rect) {
          ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);
        }
      } else {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Upload an image to start editing', canvas.width / 2, canvas.height / 2);
      }
    }
  }, [image]);

  const performMagicWand = (x: number, y: number) => {
    if (!image || !canvasRef.current || !maskCanvasRef.current) return;

    const baseCtx = canvasRef.current.getContext('2d');
    const maskCtx = maskCanvasRef.current.getContext('2d');

    if (baseCtx && maskCtx) {
      const maskData = floodFill(baseCtx, x, y, MAGIC_WAND_TOLERANCE, CANVAS_WIDTH, CANVAS_HEIGHT);

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = CANVAS_WIDTH;
      tempCanvas.height = CANVAS_HEIGHT;
      const tempCtx = tempCanvas.getContext('2d');
      tempCtx?.putImageData(maskData, 0, 0);

      maskCtx.globalCompositeOperation = 'source-over';
      maskCtx.drawImage(tempCanvas, 0, 0);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!overlayRef.current || !maskCanvasRef.current) return;
    const coords = getCanvasCoordinates(e, overlayRef.current);
    setIsDrawing(true);
    setStartPoint(coords);

    const maskCtx = maskCanvasRef.current.getContext('2d');
    if (!maskCtx) return;

    if (currentTool === EditorTool.BRUSH_MASK) {
      maskCtx.globalCompositeOperation = 'source-over';
      maskCtx.beginPath();
      maskCtx.moveTo(coords.x, coords.y);
      maskCtx.strokeStyle = SELECTION_FILL_COLOR;
      maskCtx.lineWidth = brushSize;
    } else if (currentTool === EditorTool.ERASER) {
      maskCtx.globalCompositeOperation = 'destination-out';
      maskCtx.beginPath();
      maskCtx.moveTo(coords.x, coords.y);
      maskCtx.strokeStyle = 'rgba(0,0,0,1)';
      maskCtx.lineWidth = brushSize;
    } else if (currentTool === EditorTool.MAGIC_WAND) {
      performMagicWand(coords.x, coords.y);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawing || !startPoint || !overlayRef.current) return;
    const currentPoint = getCanvasCoordinates(e, overlayRef.current);

    const overlayCtx = overlayRef.current.getContext('2d');
    const maskCtx = maskCanvasRef.current?.getContext('2d');

    if (!overlayCtx || !maskCtx) return;

    overlayCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    if (currentTool === EditorTool.BOX_SELECT) {
      overlayCtx.strokeStyle = SELECTION_STROKE_COLOR;
      overlayCtx.lineWidth = 2;
      drawRect(overlayCtx, startPoint, currentPoint);
    } else if (currentTool === EditorTool.CIRCLE_SELECT) {
      overlayCtx.strokeStyle = SELECTION_STROKE_COLOR;
      overlayCtx.lineWidth = 2;
      drawCircle(overlayCtx, startPoint, currentPoint);
    } else if (currentTool === EditorTool.BRUSH_MASK || currentTool === EditorTool.ERASER) {
      maskCtx.lineTo(currentPoint.x, currentPoint.y);
      maskCtx.stroke();

      overlayCtx.beginPath();
      overlayCtx.arc(currentPoint.x, currentPoint.y, brushSize / 2, 0, Math.PI * 2);
      overlayCtx.strokeStyle = '#94a3b8';
      overlayCtx.lineWidth = 1;
      overlayCtx.stroke();
    } else if (currentTool === EditorTool.MAGIC_WAND) {
      // Continuous Magic Wand
      performMagicWand(currentPoint.x, currentPoint.y);
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (!isDrawing || !startPoint || !overlayRef.current || !maskCanvasRef.current) return;
    const endPoint = getCanvasCoordinates(e, overlayRef.current);
    setIsDrawing(false);

    const overlayCtx = overlayRef.current.getContext('2d');
    const maskCtx = maskCanvasRef.current.getContext('2d');

    if (!overlayCtx || !maskCtx) return;

    overlayCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    maskCtx.globalCompositeOperation = 'source-over';
    maskCtx.fillStyle = SELECTION_FILL_COLOR;
    maskCtx.strokeStyle = 'transparent';

    if (currentTool === EditorTool.BOX_SELECT) {
      drawRect(maskCtx, startPoint, endPoint, true);
    } else if (currentTool === EditorTool.CIRCLE_SELECT) {
      drawCircle(maskCtx, startPoint, endPoint, true);
    } else if (currentTool === EditorTool.BRUSH_MASK || currentTool === EditorTool.ERASER) {
      maskCtx.closePath();
    }

    // Save history after any operation
    saveHistory();
  };

  return (
    <div className="relative rounded-lg overflow-hidden shadow-lg border border-slate-200 bg-slate-50"
      style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}>
      <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 z-0 pointer-events-none"
      />
      <canvas
        ref={maskCanvasRef}
        className="absolute top-0 left-0 z-10 pointer-events-none opacity-70"
      />
      <canvas
        ref={overlayRef}
        className={`absolute top-0 left-0 z-20 ${currentTool === EditorTool.SELECT ? 'cursor-default' : 'cursor-crosshair'
          }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
    </div>
  );
});

CanvasEditor.displayName = 'CanvasEditor';

export default CanvasEditor;
