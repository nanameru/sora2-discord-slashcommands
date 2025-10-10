import { appConfig } from "./config.js";
import { logger } from "./logger.js";

const API_BASE = "https://api.openai.com/v1";

// GPT-5 Responses API の型定義
export type ReasoningEffort = "minimal" | "low" | "medium" | "high";
export type TextVerbosity = "low" | "medium" | "high";

export interface ResponsesCreateOptions {
  model: string;
  input: string;
  reasoning?: {
    effort?: ReasoningEffort;
  };
  text?: {
    verbosity?: TextVerbosity;
  };
  max_output_tokens?: number;
}

export interface ResponsesCreateResult {
  id: string;
  object: string;
  created: number;
  model: string;
  output_text: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    reasoning_tokens?: number;
  };
}

const assertOk = async (response: Response, action: string) => {
  if (response.ok) {
    return;
  }

  let errorMessage = `${action} failed with status ${response.status}`;
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    if (body?.error?.message) {
      errorMessage = `${action} failed: ${body.error.message}`;
    }
  } catch {
    // ignore parse errors
  }

  throw new Error(errorMessage);
};

export class OpenAIClient {
  constructor(private readonly apiKey: string) {}

  private headers(extra?: Record<string, string>) {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      ...extra,
    };
  }

  /**
   * GPT-5 Responses API を使用してレスポンスを生成
   */
  async createResponse(options: ResponsesCreateOptions): Promise<ResponsesCreateResult> {
    const { model, input, reasoning, text, max_output_tokens } = options;
    logger.info({ model, inputLength: input.length, reasoning, text }, "Creating GPT-5 response");

    const body: Record<string, any> = {
      model,
      input,
    };

    if (reasoning) {
      body.reasoning = reasoning;
    }

    if (text) {
      body.text = text;
    }

    if (max_output_tokens) {
      body.max_output_tokens = max_output_tokens;
    }

    const response = await fetch(`${API_BASE}/responses`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let errorDetails = `Status: ${response.status}`;
      try {
        const errorBody = await response.json();
        errorDetails = JSON.stringify(errorBody, null, 2);
        logger.error({ errorBody, status: response.status }, "OpenAI API error response");
      } catch {
        const errorText = await response.text();
        errorDetails = errorText;
        logger.error({ errorText, status: response.status }, "OpenAI API error response (text)");
      }
      throw new Error(`Create response failed: ${errorDetails}`);
    }

    const result = (await response.json()) as ResponsesCreateResult;
    logger.debug({ result }, "OpenAI API response parsed");
    return result;
  }
}

export const openaiClient = new OpenAIClient(appConfig.openaiApiKey);
