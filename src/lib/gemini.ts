import { GoogleGenerativeAI } from "@google/generative-ai";

const MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-1.5-flash";

export function getGemini() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  return new GoogleGenerativeAI(key);
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export interface GenerateOptions {
  system?: string;
  temperature?: number;
  json?: boolean;
}

/** Single-shot text generation. */
export async function generateText(
  prompt: string,
  opts: GenerateOptions = {},
): Promise<string> {
  const genAI = getGemini();
  const model = genAI.getGenerativeModel({
    model: MODEL,
    systemInstruction: opts.system,
    generationConfig: {
      temperature: opts.temperature ?? 0.4,
      responseMimeType: opts.json ? "application/json" : "text/plain",
    },
  });

  const result = await model.generateContent(prompt);
  return result.response.text();
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/** Multi-turn chat with a grounding system prompt + data context. */
export async function chat(
  history: ChatTurn[],
  userMessage: string,
  system: string,
): Promise<string> {
  const genAI = getGemini();
  const model = genAI.getGenerativeModel({
    model: MODEL,
    systemInstruction: system,
    generationConfig: { temperature: 0.3 },
  });

  const chatSession = model.startChat({
    history: history.map((t) => ({
      role: t.role === "assistant" ? "model" : "user",
      parts: [{ text: t.content }],
    })),
  });

  const result = await chatSession.sendMessage(userMessage);
  return result.response.text();
}
