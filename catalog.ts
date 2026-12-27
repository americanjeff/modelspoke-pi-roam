import { fetchModels } from "./vendor/modelspoke/discovery/client.ts";
import type { OpenAIModelEntry } from "./vendor/modelspoke/discovery/types.ts";
import { normalizeRouteBaseUrl } from "./vendor/modelspoke/discovery/url.ts";

export type Endpoint = {
	readonly baseUrl: string;
	readonly key?: string;
};

export const DEFAULT_LIMITS = { contextWindow: 131072, maxTokens: 8192 } as const;

export function normalizedBaseUrl(raw: string): string {
	try {
		const value = raw.trim();
		const url = new URL(value);
		if (url.search || url.hash) throw new Error("query or fragment");
		return normalizeRouteBaseUrl(value);
	} catch {
		throw new Error("Enter a valid HTTP(S) base URL without credentials, a query, or a fragment.");
	}
}

export function permitsKey(baseUrl: string, allowHttp: boolean): boolean {
	const { protocol, hostname } = new URL(baseUrl);
	return (
		protocol === "https:" || hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || allowHttp
	);
}

const NON_CHAT = new Set([
	"embedding",
	"embeddings",
	"rerank",
	"reranker",
	"image",
	"image-generation",
	"audio",
	"stt",
	"tts",
	"sts",
	"asr",
	"whisper",
	"transcription",
	"speech",
	"markitdown",
	"classifier",
	"ocr",
]);

function isChatEntry(entry: OpenAIModelEntry): boolean {
	const output = entry.architecture?.output_modalities;
	if (Array.isArray(output) && output.includes("decisions") && !output.includes("text")) return false;
	const capabilities = entry.capabilities as Record<string, unknown> | undefined;
	for (const key of ["embeddings", "reranker", "image_generation", "audio_speech", "transcription"]) {
		if (capabilities?.[key] === true) return false;
	}
	const kind =
		typeof entry.capabilities?.modality === "string" ? entry.capabilities.modality.toLowerCase() : undefined;
	return kind === undefined || !NON_CHAT.has(kind);
}

export async function fetchCatalog(endpoint: Endpoint, signal?: AbortSignal): Promise<OpenAIModelEntry[]> {
	const timeout = AbortSignal.timeout(10000);
	const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
	const entries = await fetchModels(normalizedBaseUrl(endpoint.baseUrl), endpoint.key, combined);
	const models = new Map<string, OpenAIModelEntry>();
	for (const entry of entries) {
		if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
		if (typeof entry.id !== "string" || entry.id.length === 0 || entry.id.length > 512) continue;
		if (
			entry.id.trim() !== entry.id ||
			/\s/u.test(entry.id) ||
			[...entry.id].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
		)
			continue;
		if (!isChatEntry(entry) || models.has(entry.id)) continue;
		if (endpoint.key && endpoint.key.length >= 8 && JSON.stringify(entry).includes(endpoint.key)) {
			throw new Error("The model catalog returned credential data instead of model metadata.");
		}
		models.set(entry.id, entry);
	}
	return [...models.values()];
}
