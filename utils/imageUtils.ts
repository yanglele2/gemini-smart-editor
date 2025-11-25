
import React from 'react';
import { MAGIC_WAND_TOLERANCE, MASK_COLOR } from '../constants';
import { Point } from '../types';

export const getCanvasCoordinates = (
  event: React.MouseEvent | MouseEvent,
  canvas: HTMLCanvasElement
): Point => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
};

export const drawRect = (
  ctx: CanvasRenderingContext2D,
  start: Point,
  end: Point,
  fill = false
) => {
  const width = end.x - start.x;
  const height = end.y - start.y;
  ctx.beginPath();
  ctx.rect(start.x, start.y, width, height);
  if (fill) {
    ctx.fill();
  }
  ctx.stroke();
};

export const drawCircle = (
  ctx: CanvasRenderingContext2D,
  start: Point,
  end: Point,
  fill = false
) => {
  const radiusX = Math.abs(end.x - start.x) / 2;
  const radiusY = Math.abs(end.y - start.y) / 2;
  const centerX = Math.min(start.x, end.x) + radiusX;
  const centerY = Math.min(start.y, end.y) + radiusY;

  ctx.beginPath();
  ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
  if (fill) {
    ctx.fill();
  }
  ctx.stroke();
};

// Flood fill algorithm for Magic Wand
export const floodFill = (
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  tolerance: number,
  width: number,
  height: number
) => {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  
  // Starting pixel index
  const startPos = (Math.floor(startY) * width + Math.floor(startX)) * 4;
  const startR = data[startPos];
  const startG = data[startPos + 1];
  const startB = data[startPos + 2];
  const startA = data[startPos + 3];

  const visited = new Uint8Array(width * height);
  const stack = [Math.floor(startX), Math.floor(startY)];
  
  // Output mask data (we'll return a new ImageData to paint onto the mask layer)
  const maskImageData = new ImageData(width, height);
  const maskData = maskImageData.data;

  // Helper to check color match
  const matchColor = (pos: number) => {
    const r = data[pos];
    const g = data[pos + 1];
    const b = data[pos + 2];
    const a = data[pos + 3];
    
    // Simple Euclidean distance or just absolute difference sum
    const diff = 
      Math.abs(r - startR) +
      Math.abs(g - startG) +
      Math.abs(b - startB) +
      Math.abs(a - startA);
      
    return diff <= tolerance * 4; 
  };

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    const pos = (y * width + x);
    const pixelPos = pos * 4;

    if (visited[pos]) continue;
    visited[pos] = 1;

    // Set mask pixel to red (semi-transparent)
    maskData[pixelPos] = 255;     // R
    maskData[pixelPos + 1] = 0;   // G
    maskData[pixelPos + 2] = 0;   // B
    maskData[pixelPos + 3] = 100; // A (Transparency)

    // Check neighbors
    const neighbors = [
      { nx: x + 1, ny: y },
      { nx: x - 1, ny: y },
      { nx: x, ny: y + 1 },
      { nx: x, ny: y - 1 },
    ];

    for (const { nx, ny } of neighbors) {
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const nPos = (ny * width + nx);
        if (!visited[nPos]) {
          const nPixelPos = nPos * 4;
          if (matchColor(nPixelPos)) {
             stack.push(nx, ny);
          }
        }
      }
    }
  }

  return maskImageData;
};

export const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      // Remove data URL prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export interface SupportedDimension {
  w: number;
  h: number;
  ratio: number;
  str: string;
}

/**
 * Calculates the best standard resolution that fits the image completely (Scale-to-Fit).
 * Returns strict dimensions supported by Gemini to avoid 500 errors.
 */
export const getBestFitDimensions = (width: number, height: number): SupportedDimension => {
  const originalRatio = width / height;

  // Standard 1K resolutions for Gemini 3 Pro
  const targets = [
      { w: 1024, h: 1024, ratio: 1, str: "1:1" },
      { w: 768, h: 1024, ratio: 0.75, str: "3:4" },
      { w: 1024, h: 768, ratio: 1.3333, str: "4:3" },
      { w: 576, h: 1024, ratio: 0.5625, str: "9:16" },
      { w: 1024, h: 576, ratio: 1.7778, str: "16:9" },
  ];

  // Find target with closest aspect ratio
  return targets.reduce((prev, curr) => 
      Math.abs(curr.ratio - originalRatio) < Math.abs(prev.ratio - originalRatio) ? curr : prev
  );
};
