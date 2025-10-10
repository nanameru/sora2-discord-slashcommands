import { appConfig } from "./config.js";
import { logger } from "./logger.js";

const API_BASE = "https://api.openai.com/v1";

export type SoraVideoStatus = "queued" | "in_progress" | "completed" | "failed";

export interface SoraVideo {
  id: string;
  object: "video";
  created_at: number;
  status: SoraVideoStatus;
  model: string;
  progress?: number;
  seconds?: string | number;
  size?: string;
  error?: {
    message?: string;
    type?: string;
    param?: string;
    code?: string;
  };
}

export interface CreateVideoOptions {
  prompt: string;
  model: string;
  seconds?: number;
  size?: string;
}

export interface PollResult {
  status: SoraVideoStatus;
  video: SoraVideo;
  errorMessage?: string;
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

export class SoraClient {
  constructor(private readonly apiKey: string) {}

  private headers(extra?: Record<string, string>) {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      ...extra,
    };
  }

  async createVideo(options: CreateVideoOptions): Promise<SoraVideo> {
    const { prompt, model, seconds, size } = options;
    logger.info({ prompt, model, seconds, size }, "Creating Sora video job");

    const form = new FormData();
    form.set("prompt", prompt);
    form.set("model", model);
    if (seconds) {
      form.set("seconds", seconds.toString());
    }
    if (size) {
      form.set("size", size);
    }

    const response = await fetch(`${API_BASE}/videos`, {
      method: "POST",
      headers: this.headers(),
      body: form,
    });

    if (!response.ok) {
      let errorDetails = `Status: ${response.status}`;
      try {
        const errorBody = await response.json();
        errorDetails = JSON.stringify(errorBody, null, 2);
        logger.error({ errorBody }, "Sora API error response");
      } catch {
        const errorText = await response.text();
        errorDetails = errorText;
        logger.error({ errorText }, "Sora API error response (text)");
      }
      throw new Error(`Create video failed: ${errorDetails}`);
    }

    return (await response.json()) as SoraVideo;
  }

  async retrieve(videoId: string): Promise<SoraVideo> {
    const response = await fetch(`${API_BASE}/videos/${videoId}`, {
      method: "GET",
      headers: this.headers(),
    });

    await assertOk(response, "Retrieve video status");
    return (await response.json()) as SoraVideo;
  }

  async pollUntilTerminalState(
    videoId: string,
    {
      pollIntervalMs,
      timeoutMs,
      onProgress,
    }: {
      pollIntervalMs: number;
      timeoutMs: number;
      onProgress?: (video: SoraVideo) => Promise<void> | void;
    }
  ): Promise<PollResult> {
    let elapsed = 0;

    while (elapsed <= timeoutMs) {
      const video = await this.retrieve(videoId);
      logger.debug(
        { videoId, status: video.status, progress: video.progress },
        "Polled Sora video status"
      );

      if (onProgress) {
        await onProgress(video);
      }

      if (video.status === "completed") {
        return { status: video.status, video };
      }

      if (video.status === "failed") {
        const errorMessage =
          video.error?.message ?? "Video generation failed";
        return { status: video.status, video, errorMessage };
      }

      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
      elapsed += pollIntervalMs;
    }

    const video = await this.retrieve(videoId);
    return {
      status: video.status,
      video,
      errorMessage: `Timed out after ${timeoutMs / 1000} seconds while waiting for video ${videoId}`,
    };
  }

  async downloadVideoContent(videoId: string): Promise<{ buffer: Buffer; contentType: string }> {
    const response = await fetch(`${API_BASE}/videos/${videoId}/content`, {
      method: "GET",
      headers: this.headers(),
    });

    await assertOk(response, "Download video");

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const contentType =
      response.headers.get("content-type") ?? "video/mp4";

    logger.info(
      { videoId, sizeMb: (buffer.byteLength / (1024 * 1024)).toFixed(2) },
      "Downloaded Sora video content"
    );

    return { buffer, contentType };
  }
}

export const soraClient = new SoraClient(appConfig.openaiApiKey);
