import OpenAI from "openai";

const useOpenRouter = !!process.env.OPENROUTER_API_KEY;

export const LLM_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o";

const reasoningRequested = process.env.OPENAI_REASONING_ENABLED?.toLowerCase() === "true";

export const REASONING_ENABLED = useOpenRouter && reasoningRequested;

export const REASONING_PARAM: { reasoning?: { enabled: true } } = REASONING_ENABLED
  ? { reasoning: { enabled: true } }
  : {};

export function getLLMClient(): OpenAI {
  return new OpenAI({
    apiKey: useOpenRouter
      ? (process.env.OPENROUTER_API_KEY as string)
      : (process.env.OPENAI_API_KEY as string),
    baseURL: useOpenRouter
      ? (process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1")
      : undefined,
    maxRetries: 5,
  });
}
