
import { GoogleGenAI, Modality } from "@google/genai";
import { ImageFile } from '../types';
import { AspectRatio, FaceSelectionAspectRatio } from '../constants';

const MAX_RETRIES = 5;
const INITIAL_DELAY_MS = 2000;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const getAiInstance = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        throw new Error("API_KEY is not set in the environment.");
    }
    return new GoogleGenAI({ apiKey });
}

const handleApiResponse = (response: any, apiFunctionName: string): string => {
    const candidate = response.candidates?.[0];

    if (!candidate || !candidate.content || !candidate.content.parts) {
        console.error(`Invalid response structure from Gemini API (${apiFunctionName}):`, JSON.stringify(response, null, 2));
        const finishReason = candidate?.finishReason;
        
        if (finishReason === 'IMAGE_OTHER') {
            throw new Error("Не удалось обработать изображение. Попробуйте другое фото, так как эта модель не может его прочитать.");
        }
        if (finishReason === 'SAFETY') {
            throw new Error("Запрос заблокирован по соображениям безопасности. Попробуйте другое изображение или промпт.");
        }
        
        let errorMessage = `Retriable: Invalid or empty response from Gemini API. Finish reason: ${finishReason || 'unknown'}.`;
        throw new Error(errorMessage);
    }
    
    for (const part of candidate.content.parts) {
        if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
    }
    throw new Error("No image data found in the response parts.");
};

const executeApiCall = async <T>(apiCall: () => Promise<T>, functionName: string): Promise<T> => {
    let attempt = 1;
    while (attempt <= MAX_RETRIES + 1) {
        try {
            return await apiCall();
        } catch (error) {
            const errorStr = String(error);
            const isRetriableError = errorStr.includes('429') || errorStr.includes('RESOURCE_EXHAUSTED') || errorStr.includes('Retriable:');

            if (isRetriableError && attempt <= MAX_RETRIES) {
                const delay = INITIAL_DELAY_MS * Math.pow(2, attempt - 1);
                console.warn(`Retriable error during ${functionName}. Retrying in ${delay / 1000}s... (Attempt ${attempt}/${MAX_RETRIES})`);
                await sleep(delay);
                attempt++;
            } else {
                console.error(`Error in ${functionName} on attempt ${attempt}:`, error);
                throw error;
            }
        }
    }
    throw new Error(`${functionName} failed after exhausting all retries.`);
};

export const generatePortrait = (
  imageFiles: ImageFile[],
  fullPrompt: string,
  backgroundFile: ImageFile | null,
  clothingFile: ImageFile | null,
  poseFile: ImageFile | null,
  model: string
): Promise<string> => {
  return executeApiCall(async () => {
      const ai = getAiInstance();
      
      const parts: any[] = [];

      // 1. Objective
      parts.push({ text: "OBJECTIVE: You are a professional photo editor. You must generate a new image that combines the FACE of Person A with the CLOTHING of Person B." });
      
      // 2. Identity (Person A)
      parts.push({ text: "PERSON A (FACE SOURCE): Use this person's face, facial features, skin tone, and identity. The final image MUST look like Person A. \nPRIORITY: The face must match Person A exactly." });
      imageFiles.forEach(file => {
          parts.push({ inlineData: { data: file.base64, mimeType: file.mimeType } });
      });

      // 3. Clothing (Person B)
      if (clothingFile) {
          parts.push({ text: "PERSON B (CLOTHING SOURCE): Use this person's outfit (clothing style, texture, fit). \nCRITICAL NEGATIVE CONSTRAINT: DO NOT use Person B's face. Ignore the head of Person B completely. You are only stealing their clothes." });
          parts.push({ inlineData: { data: clothingFile.base64, mimeType: clothingFile.mimeType } });
      }

      // 4. Pose (Person C?)
      if (poseFile) {
          parts.push({ text: "POSE SOURCE: Use the body posture, hand position, and head angle from this image. \nCRITICAL NEGATIVE CONSTRAINT: DO NOT use the face or clothes from this image. Only copy the POSE." });
          parts.push({ inlineData: { data: poseFile.base64, mimeType: poseFile.mimeType } });
      }

      // 5. Background
      if (backgroundFile) {
          parts.push({ text: "BACKGROUND SOURCE: Use this image as the environment/scenery." });
          parts.push({ inlineData: { data: backgroundFile.base64, mimeType: backgroundFile.mimeType } });
      }

      // 6. Synthesis Instructions
      let finalInstructions = "FINAL GENERATION STEPS: \n1. Create a photorealistic image. \n2. The person MUST have the FACE of Person A. \n3. The person MUST wear the CLOTHES of Person B (if provided).";
      if (poseFile) finalInstructions += " \n4. The person MUST adopt the POSE from the Pose Source.";
      if (backgroundFile) finalInstructions += " \n5. Place them in the provided BACKGROUND SOURCE.";
      
      parts.push({ text: `${finalInstructions} \n\nAdditional Prompt Details: ${fullPrompt}` });
      
      const response = await ai.models.generateContent({
          model: model,
          contents: { parts },
          config: { responseModalities: [Modality.IMAGE] },
      });
      
      return handleApiResponse(response, 'generatePortrait');
  }, 'generatePortrait');
};

export const generateImageWithGemini = (prompt: string, aspectRatio: AspectRatio, resolution: string, formatFile: ImageFile, styleFile: ImageFile | null): Promise<string> => {
    return executeApiCall(async () => {
        const ai = getAiInstance();
        let fullPrompt = `The provided image is a black template that defines the required aspect ratio. Your output MUST match this aspect ratio. The user's prompt is: "${prompt}". The image should be 8k, ultra high detail, photorealistic.`;
        const parts: ({ inlineData: { data: string; mimeType: string; }; } | { text: string; })[] = [
          { inlineData: { data: formatFile.base64, mimeType: formatFile.mimeType } }
        ];

        if (styleFile) {
            parts.push({ inlineData: { data: styleFile.base64, mimeType: styleFile.mimeType } });
            fullPrompt = `Use Image 2 as a style reference. The user's prompt is: "${prompt}". Recreate the content of the prompt in the style of Image 2. Image 1 is a black template that defines the required aspect ratio. Your output MUST match this aspect ratio.`;
        }
        parts.push({ text: fullPrompt });

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts },
            config: { responseModalities: [Modality.IMAGE] },
        });
        return handleApiResponse(response, 'generateImageWithGemini');
    }, 'generateImageWithGemini');
};

export const generateImagesWithImagen = (prompt: string, aspectRatio: AspectRatio, numberOfImages: number, resolution: string): Promise<string[]> => {
    return executeApiCall(async () => {
        const ai = getAiInstance();
        const fullPrompt = `${prompt}. 8k, ultra high detail, photorealistic, aim for a high resolution around ${resolution} pixels.`;

        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: fullPrompt,
            config: {
                numberOfImages: numberOfImages,
                outputMimeType: 'image/png',
                aspectRatio: aspectRatio,
            },
        });

        if (!response.generatedImages || response.generatedImages.length === 0) {
            console.error("Imagen generation failed:", JSON.stringify(response, null, 2));
            throw new Error("No images were generated by Imagen API.");
        }
        return response.generatedImages.map(img => `data:image/png;base64,${img.image.imageBytes}`);
    }, 'generateImagesWithImagen');
};

export const generateImageVariation = (
  baseImage: ImageFile, 
  prompt: string, 
  resolution: string,
  aspectRatio: AspectRatio | FaceSelectionAspectRatio,
  styleFile: ImageFile | null
): Promise<string> => {
    return executeApiCall(async () => {
        const ai = getAiInstance();
        const parts: ({ inlineData: { data: string; mimeType: string; }; } | { text: string; })[] = [
          { inlineData: { data: baseImage.base64, mimeType: baseImage.mimeType } },
          ...(styleFile ? [{ inlineData: { data: styleFile.base64, mimeType: styleFile.mimeType } }] : []),
          { text: prompt },
        ];
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts },
            config: { responseModalities: [Modality.IMAGE] },
        });
        return handleApiResponse(response, 'generateImageVariation');
    }, 'generateImageVariation');
};

export const generateFace = (
    prompt: string, 
    model: string, 
    aspectRatio: FaceSelectionAspectRatio,
    formatFile: ImageFile
): Promise<string> => {
    return executeApiCall(async () => {
        const ai = getAiInstance();
        if (model === 'imagen-4.0-generate-001') {
            const response = await ai.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt: prompt,
                config: { numberOfImages: 1, outputMimeType: 'image/png', aspectRatio: aspectRatio },
            });
            if (!response.generatedImages || response.generatedImages.length === 0) throw new Error("No images generated by Imagen.");
            return `data:image/png;base64,${response.generatedImages[0].image.imageBytes}`;
        } else {
            const parts = [
                { inlineData: { data: formatFile.base64, mimeType: formatFile.mimeType } },
                { text: `The provided image is a black template that defines the required aspect ratio. Your output MUST match this aspect ratio. User prompt: "${prompt}"` }
            ];

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts },
                config: { responseModalities: [Modality.IMAGE] },
            });
            return handleApiResponse(response, 'generateFace');
        }
    }, 'generateFace');
};

export const editImageWithGemini = (
  baseImage: ImageFile,
  prompt: string,
  styleImage: ImageFile | null
): Promise<string> => {
    return executeApiCall(async () => {
        const ai = getAiInstance();
        const parts = [
            { inlineData: { data: baseImage.base64, mimeType: baseImage.mimeType } },
            ...(styleImage ? [{ inlineData: { data: styleImage.base64, mimeType: styleImage.mimeType } }] : []),
            { text: prompt },
        ];

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts },
            config: { responseModalities: [Modality.IMAGE] },
        });
        return handleApiResponse(response, 'editImageWithGemini');
    }, 'editImageWithGemini');
};

// --- Helper functions for Audio ---

function base64ToUint8Array(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function writeString(view: DataView, offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
}

function createWavHeader(dataLength: number, sampleRate: number = 24000, numChannels: number = 1, bitsPerSample: number = 16) {
    const buffer = new ArrayBuffer(44);
    const view = new DataView(buffer);

    // RIFF identifier
    writeString(view, 0, 'RIFF');
    // File length
    view.setUint32(4, 36 + dataLength, true);
    // RIFF type
    writeString(view, 8, 'WAVE');
    // Format chunk identifier
    writeString(view, 12, 'fmt ');
    // Format chunk length
    view.setUint32(16, 16, true);
    // Sample format (1 is PCM)
    view.setUint16(20, 1, true);
    // Channels
    view.setUint16(22, numChannels, true);
    // Sample rate
    view.setUint32(24, sampleRate, true);
    // Byte rate
    view.setUint32(28, sampleRate * numChannels * bitsPerSample / 8, true);
    // Block align
    view.setUint16(32, numChannels * bitsPerSample / 8, true);
    // Bits per sample
    view.setUint16(34, bitsPerSample, true);
    // Data chunk identifier
    writeString(view, 36, 'data');
    // Data chunk length
    view.setUint32(40, dataLength, true);

    return buffer;
}

export const generateSpeech = (
    text: string,
    voiceName: string,
    instruction?: string
): Promise<string> => {
    return executeApiCall(async () => {
        const ai = getAiInstance();
        const finalPrompt = instruction ? `${instruction}: ${text}` : text;
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-preview-tts',
            contents: { parts: [{ text: finalPrompt }] },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName },
                    },
                },
            },
        });

        const candidate = response.candidates?.[0];
        const base64Audio = candidate?.content?.parts?.[0]?.inlineData?.data;

        if (!base64Audio) {
            throw new Error("No audio data returned from Gemini API");
        }

        const pcmData = base64ToUint8Array(base64Audio);
        const wavHeader = createWavHeader(pcmData.length, 24000, 1, 16);
        
        const blob = new Blob([wavHeader, pcmData], { type: 'audio/wav' });
        return URL.createObjectURL(blob);

    }, 'generateSpeech');
};
