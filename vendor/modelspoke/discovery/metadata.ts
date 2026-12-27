import { canonicalizeThinkingLevelMap, isPlainObject } from "../resolve/canonical.ts";
import type { CanonicalModelFields, Compat, DiscoveryModelInfo, ModelModality, ThinkingLevelMap } from "../types.ts";
import type { LlamaSwapMeta, ModelCompat, OpenAIModelEntry } from "./types.ts";

export function toPositiveInt(value: unknown): number | undefined {
	if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
	if (typeof value === "string" && /^\d+$/.test(value)) {
		const parsed = Number(value);
		return parsed > 0 ? parsed : undefined;
	}
	return undefined;
}

function getLlamaSwapMeta(entry: OpenAIModelEntry): Record<string, unknown> | undefined {
	const meta = entry.meta;
	if (!meta || typeof meta !== "object") return undefined;
	const ls = meta.llamaswap;
	return ls && typeof ls === "object" ? (ls as Record<string, unknown>) : undefined;
}

export function extractName(entry: OpenAIModelEntry): string | undefined {
	const ls = getLlamaSwapMeta(entry);
	const fromMeta = ls?.name;
	if (typeof fromMeta === "string" && fromMeta.length > 0) return fromMeta;
	if (typeof entry.name === "string" && entry.name.length > 0) return entry.name;
	return undefined;
}

export function extractInput(entry: OpenAIModelEntry): ModelModality[] | undefined {
	const raw = entry.architecture?.input_modalities;
	const set = new Set<ModelModality>();
	if (Array.isArray(raw)) {
		for (const modality of raw) if (modality === "text" || modality === "image") set.add(modality);
	}
	if (entry.capabilities?.vision === true) set.add("image");
	if (set.size === 0) return undefined;
	set.add("text");
	const out: ModelModality[] = [];
	if (set.has("text")) out.push("text");
	if (set.has("image")) out.push("image");
	return out;
}

export function extractReasoning(entry: OpenAIModelEntry): boolean | undefined {
	const value = getLlamaSwapMeta(entry)?.reasoning;
	if (value === true) return true;
	if (isPlainObject(value) && value.supported === true) return true;
	return undefined;
}

export function extractThinkingLevelMap(entry: OpenAIModelEntry): ThinkingLevelMap | undefined {
	return canonicalizeThinkingLevelMap(getLlamaSwapMeta(entry)?.thinkingLevelMap);
}

export function extractCompat(entry: OpenAIModelEntry): ModelCompat | undefined {
	const raw = getLlamaSwapMeta(entry)?.compat;
	return raw && typeof raw === "object" ? (raw as ModelCompat) : undefined;
}

export function extractMaxTokens(entry: OpenAIModelEntry): number | undefined {
	const topLevel = toPositiveInt(entry.output_length) ?? toPositiveInt(entry.max_tokens);
	if (topLevel) return topLevel;
	const ls = getLlamaSwapMeta(entry);
	return toPositiveInt(ls?.maxTokens) ?? toPositiveInt(ls?.output_length) ?? toPositiveInt(ls?.max_tokens);
}

export function extractContextWindow(
	entry: OpenAIModelEntry,
	options?: { includeMaxModelLen?: boolean },
): number | undefined {
	const topLevel =
		toPositiveInt(entry.context_length) ??
		toPositiveInt(entry.max_context_length) ??
		toPositiveInt(entry.context_window);
	if (topLevel) return topLevel;
	if (options?.includeMaxModelLen) {
		const maxModelLen = toPositiveInt(entry.max_model_len);
		if (maxModelLen) return maxModelLen;
	}
	const ls = getLlamaSwapMeta(entry);
	const fromLs =
		toPositiveInt(ls?.context_length) ??
		toPositiveInt(ls?.context) ??
		toPositiveInt(ls?.max_context) ??
		toPositiveInt(ls?.max_context_length);
	if (fromLs) return fromLs;
	const meta = entry.meta;
	if (meta && typeof meta === "object") {
		const fromMeta = toPositiveInt(meta.n_ctx);
		if (fromMeta) return fromMeta;
	}
	const metadata = entry.metadata;
	if (metadata && typeof metadata === "object") {
		const md = metadata as Record<string, unknown>;
		return toPositiveInt(md.context_length) ?? toPositiveInt(md.context);
	}
	return undefined;
}

export function extractToolCalling(entry: OpenAIModelEntry): boolean {
	if (entry.capabilities?.function_calling === true) return true;
	return Array.isArray(entry.supported_parameters) && entry.supported_parameters.includes("tools");
}

export function extractFromEntry(entry: OpenAIModelEntry): DiscoveryModelInfo {
	const raw: unknown = entry;
	if (!isPlainObject(raw))
		return {
			id: typeof raw === "string" && raw.length > 0 ? raw : "",
			discoveredCanonical: undefined,
			rawMeta: undefined,
		};
	const discovered: CanonicalModelFields = {};
	const input = extractInput(entry);
	if (input) discovered.input = input;
	const reasoning = extractReasoning(entry);
	if (reasoning !== undefined) discovered.reasoning = reasoning;
	const thinkingLevelMap = extractThinkingLevelMap(entry);
	if (thinkingLevelMap) discovered.thinkingLevelMap = thinkingLevelMap;
	const compat = extractCompat(entry);
	if (compat) discovered.compat = compat as Compat;
	const maxTokens = extractMaxTokens(entry);
	if (maxTokens !== undefined) discovered.maxTokens = maxTokens;
	const contextWindow = extractContextWindow(entry);
	if (contextWindow !== undefined) discovered.contextWindow = contextWindow;
	const meta = entry.meta;
	const rawMeta =
		meta && typeof meta === "object" && isPlainObject(meta.llamaswap) ? (meta.llamaswap as LlamaSwapMeta) : undefined;
	return {
		id: entry.id,
		name: extractName(entry),
		discoveredCanonical: Object.keys(discovered).length > 0 ? discovered : undefined,
		rawMeta,
	};
}
