import type { OpenAIModelEntry, OpenAIModelsListResponse } from "./types.ts";

const MAX_CATALOG_BYTES = 2 * 1024 * 1024;
const MAX_MODELS = 4096;

export class ModelspokeClientError extends Error {
	readonly status?: number;

	constructor(message: string, status?: number) {
		super(message);
		this.name = "ModelspokeClientError";
		this.status = status;
	}
}

export async function fetchModels(baseUrl: string, apiKey?: string, signal?: AbortSignal): Promise<OpenAIModelEntry[]> {
	const url = `${baseUrl.replace(/\/$/, "")}/models`;
	const headers: Record<string, string> = { Accept: "application/json" };
	if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
	let response: Response;
	try {
		response = await fetch(url, { method: "GET", headers, signal, redirect: "error" });
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new ModelspokeClientError(`Cannot reach server at ${url}: ${message}`);
	}
	if (!response.ok) throw new ModelspokeClientError(`Server returned HTTP ${response.status}`, response.status);
	let payload: OpenAIModelsListResponse;
	try {
		payload = (await readJson(response)) as OpenAIModelsListResponse;
	} catch (error) {
		if (error instanceof ModelspokeClientError) throw error;
		throw new ModelspokeClientError("Invalid JSON from server /v1/models", response.status);
	}
	if (!payload || typeof payload !== "object" || !Array.isArray(payload.data))
		throw new ModelspokeClientError("Unexpected /v1/models response: missing data array", response.status);
	if (payload.data.length > MAX_MODELS) throw new ModelspokeClientError("Model catalog is too large", response.status);
	return payload.data;
}

async function readJson(response: Response): Promise<unknown> {
	const reader = response.body?.getReader();
	if (!reader) return response.json();
	const decoder = new TextDecoder();
	let text = "";
	let received = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			received += value.byteLength;
			if (received > MAX_CATALOG_BYTES) {
				await reader.cancel().catch(() => {});
				throw new ModelspokeClientError("Model catalog is too large", response.status);
			}
			text += decoder.decode(value, { stream: true });
		}
	} finally {
		reader.releaseLock();
	}
	return JSON.parse(text + decoder.decode()) as unknown;
}
