export type Speaker = 'Alex' | 'Jamie';

export interface DialogueLine {
  speaker: Speaker;
  text: string;
  id: string; // Unique ID for keying and tracking audio
}

export interface Source {
  title?: string;
  uri?: string;
}

export interface ScriptResponse {
  dialogue: Array<{
    speaker: string;
    text: string;
  }>;
  sources?: Source[];
}

export interface AudioQueueItem {
  id: string;
  buffer: AudioBuffer;
}

export interface Part {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface ChatMessage {
  role: 'user' | 'model';
  parts: Part[];
}