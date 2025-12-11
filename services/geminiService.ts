import { GoogleGenAI, Modality, Type } from "@google/genai";
import { SYSTEM_INSTRUCTION } from "../constants";
import { ChatMessage, ScriptResponse, Speaker, Part, Source } from "../types";

const apiKey = process.env.API_KEY || '';

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey });

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const generatePodcastScript = async (
  history: ChatMessage[],
  newMessage: string,
  media?: { mimeType: string; data: string }
): Promise<ScriptResponse> => {
  try {
    const modelId = "gemini-2.5-flash";

    // Detect if the user provided a URL (simple regex)
    const hasUrl = /https?:\/\/[^\s]+/.test(newMessage);
    
    // enhance the message prompt based on input type
    let augmentedMessage = newMessage;
    if (hasUrl) {
      augmentedMessage = `${newMessage} \n\n[SYSTEM NOTICE]: The user has provided a URL. Use Google Search to find the specific content, transcript, summary, or details of this page/video. The podcast dialogue MUST discuss the specific topics found in the search results, not just the URL itself.`;
    }

    const currentParts: Part[] = [{ text: augmentedMessage }];
    
    // If media is attached, prepend it to the parts of this message
    if (media) {
      currentParts.unshift({
        inlineData: {
          mimeType: media.mimeType,
          data: media.data
        }
      });
    }

    // Dynamic Configuration
    // If URL is present, we MUST use Google Search and CANNOT use responseSchema/responseMimeType
    // If no URL, we prefer responseSchema for structured reliability
    let config: any = {
      systemInstruction: SYSTEM_INSTRUCTION,
    };

    if (hasUrl) {
      config.tools = [{ googleSearch: {} }];
      // When using tools, we cannot enforce JSON schema or MimeType on Gemini 2.5 Flash in some contexts,
      // and specifically the instructions say DO NOT set them for Search Grounding.
    } else {
      config.responseMimeType = "application/json";
      config.responseSchema = {
        type: Type.OBJECT,
        properties: {
          dialogue: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                speaker: { type: Type.STRING },
                text: { type: Type.STRING }
              },
              required: ["speaker", "text"]
            }
          }
        },
        required: ["dialogue"]
      };
    }

    const response = await ai.models.generateContent({
      model: modelId,
      contents: [
        ...history,
        { role: 'user', parts: currentParts }
      ],
      config: config
    });

    let text = response.text;
    if (!text) throw new Error("No text returned from Gemini");

    // Cleanup JSON if necessary (especially when Schema is disabled, model might wrap in markdown)
    if (hasUrl) {
      text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    }

    const scriptResponse = JSON.parse(text) as ScriptResponse;

    // Extract Grounding Metadata (Sources) if available
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      const sources: Source[] = chunks
        .map((chunk: any) => ({
          title: chunk.web?.title,
          uri: chunk.web?.uri
        }))
        .filter((s: Source) => s.uri); // Filter out empty sources
      
      scriptResponse.sources = sources;
    }

    return scriptResponse;

  } catch (error) {
    console.error("Error generating script:", error);
    // Fallback in case of error
    return {
      dialogue: [{ speaker: "Jamie", text: "I'm having trouble accessing that content. It might be a broken link or a format I can't read." }]
    };
  }
};

export const generateSpeech = async (text: string, speaker: Speaker): Promise<string | null> => {
  const modelId = "gemini-2.5-flash-preview-tts";
  
  // Mapping speakers to voices
  // Puck -> Energetic (Alex)
  // Fenrir -> Deep/Serious (Jamie)
  const voiceName = speaker === 'Alex' ? 'Puck' : 'Fenrir';

  let attempts = 0;
  const maxAttempts = 10; // Increased attempts to handle rate limits

  while (attempts < maxAttempts) {
    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName }
            }
          }
        }
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      return base64Audio || null;

    } catch (error: any) {
      const isRetryable = 
        error.message?.includes('429') || 
        error.message?.includes('503') ||
        error.status === 'RESOURCE_EXHAUSTED' || 
        error.code === 429 ||
        error.code === 503;

      if (isRetryable) {
        attempts++;
        if (attempts >= maxAttempts) {
           console.error("Max retries exceeded for speech generation.");
           return null;
        }
        // Exponential backoff: 2s, 4s, 8s, 16s...
        const delay = Math.pow(2, attempts) * 1000 + (Math.random() * 1000);
        console.warn(`Gemini TTS Rate Limit (${error.code || '429'}). Retrying in ${Math.round(delay)}ms...`);
        await sleep(delay);
        continue;
      }
      
      console.error("Error generating speech:", error);
      return null;
    }
  }
  return null;
};