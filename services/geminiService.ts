
import { GoogleGenAI } from '@google/genai';
import { MODEL_NAME } from '../constants';
import { blobToBase64 } from '../utils/imageUtils';

export class GeminiService {
  private static instance: GeminiService;
  
  private constructor() {}

  public static getInstance(): GeminiService {
    if (!GeminiService.instance) {
      GeminiService.instance = new GeminiService();
    }
    return GeminiService.instance;
  }

  private async getClient(forceKeySelection = false): Promise<GoogleGenAI> {
    // Check/Request API Key for Veo/Banana Pro models
    if (window.aistudio) {
        if (forceKeySelection || !(await window.aistudio.hasSelectedApiKey())) {
            await window.aistudio.openSelectKey();
        }
    }
    
    const apiKey = process.env.API_KEY;

    if (!apiKey) {
      if (window.aistudio) {
          try {
              await window.aistudio.openSelectKey();
              const retryKey = process.env.API_KEY;
              if (retryKey) {
                  return new GoogleGenAI({ apiKey: retryKey });
              }
          } catch(e) {
              console.error("Failed to select key:", e);
          }
      }
      throw new Error("API Key not found. Please select a valid paid API Key.");
    }
    return new GoogleGenAI({ apiKey });
  }

  private isAuthError(error: any): boolean {
    const msg = (error.message || '').toLowerCase();
    return msg.includes('permission') || msg.includes('denied') || (error.code === 403) || (error.status === 403) ||
           msg.includes('unauthenticated') || msg.includes('401') || (error.code === 401) || (error.status === 401) || 
           msg.includes('api keys are not supported') || msg.includes('credentials_missing');
  }

  /**
   * Generates a new image from text.
   */
  public async generateImage(prompt: string, retryCount = 0): Promise<string> {
    try {
        const ai = await this.getClient();
        
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: {
            parts: [
              { text: prompt }
            ]
          },
          config: {
              imageConfig: {
                  imageSize: "1K",
                  aspectRatio: "1:1" 
              }
          }
        });

        const candidates = response.candidates;
        if (!candidates || candidates.length === 0) {
          throw new Error("No image generated.");
        }

        const parts = candidates[0].content.parts;
        for (const part of parts) {
          if (part.inlineData && part.inlineData.data) {
            return `data:image/png;base64,${part.inlineData.data}`;
          }
        }
        
        throw new Error("No image data found in response.");
    } catch (error: any) {
        if (retryCount === 0 && this.isAuthError(error) && window.aistudio) {
            await window.aistudio.openSelectKey();
            return this.generateImage(prompt, 1);
        }
        throw error;
    }
  }

  /**
   * Edits an existing image based on prompt.
   * Removed strict config to allow model to infer from input blob.
   */
  public async editImage(imageFile: File, prompt: string, retryCount = 0): Promise<string> {
    try {
        const ai = await this.getClient();
        const base64Data = await blobToBase64(imageFile);
        
        // For editing/inpainting, we do NOT send imageConfig. 
        // The model infers resolution and aspect ratio from the input image.
        // Sending conflicting config often causes 500 errors.
        
        const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: {
              parts: [
                {
                  inlineData: {
                    data: base64Data,
                    mimeType: 'image/png', 
                  },
                },
                {
                  text: prompt,
                },
              ],
            }
          });
      
          const candidates = response.candidates;
          if (!candidates || candidates.length === 0) {
            throw new Error("No edited image generated.");
          }
      
          const parts = candidates[0].content.parts;
          for (const part of parts) {
            if (part.inlineData && part.inlineData.data) {
              return `data:image/png;base64,${part.inlineData.data}`;
            }
          }
          
          throw new Error("No image data found in response.");
    } catch (error: any) {
        if (retryCount === 0 && this.isAuthError(error) && window.aistudio) {
            await window.aistudio.openSelectKey();
            return this.editImage(imageFile, prompt, 1);
        }
        
        if (error.status === 500 || (error.message && error.message.includes("500"))) {
             console.error("Gemini 500 Error details:", error);
             throw new Error("The AI service encountered an internal error. Please try again with a simpler prompt or a different image.");
        }
        
        throw error;
    }
  }
}
