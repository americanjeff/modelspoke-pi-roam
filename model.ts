import type { JsonValue, Model } from "@earendil-works/pi-roam/v1";
import type { ModelCapability } from "./capabilities.ts";
import { DEFAULT_LIMITS } from "./catalog.ts";
import { PROVIDER_TYPE } from "./contract.ts";
import { extractFromEntry } from "./vendor/modelspoke/discovery/metadata.ts";
import type { OpenAIModelEntry } from "./vendor/modelspoke/discovery/types.ts";
import { CANONICAL_LEVELS, isPlainObject } from "./vendor/modelspoke/resolve/canonical.ts";
import type { ThinkingLevelMap } from "./vendor/modelspoke/types.ts";

export type ChatModel = Model<"openai-completions">;

const ZERO_COST = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
const PUBLIC_COMPAT_FIELDS = {
	supportsStore: "boolean",
	supportsDeveloperRole: "boolean",
	supportsReasoningEffort: "boolean",
	supportsUsageInStreaming: "boolean",
	supportsFinishReason: "boolean",
	maxTokensField: "string",
	requiresToolResultName: "boolean",
	requiresAssistantAfterToolResult: "boolean",
	requiresNonNullAssistantContent: "boolean",
	requiresToolsWithToolHistory: "boolean",
	requiresThinkingAsText: "boolean",
	requiresReasoningContentOnAssistantMessages: "boolean",
	thinkingFormat: "string",
	supportsStrictMode: "boolean",
	supportsOpenAIGrammarTools: "boolean",
	supportsMidConvoSystemMessages: "boolean",
	supportsMidConvoToolAdditions: "boolean",
	supportsThinkingTokenBudget: "boolean",
	thinkingTokenBudgetField: "string",
	cacheControlFormat: "string",
	sendSessionAffinityHeaders: "boolean",
	sessionAffinityFormat: "string",
	supportsLongCacheRetention: "boolean",
	promptCacheKeyMode: "string",
	vllmPriority: "number",
	zaiToolStream: "boolean",
} as const;

function publicCompat(compat: ChatModel["compat"]): ModelCapability["compat"] {
	if (compat === undefined) return undefined;
	const out: Record<string, JsonValue> = {};
	for (const [key, type] of Object.entries(PUBLIC_COMPAT_FIELDS)) {
		const value = (compat as unknown as Record<string, unknown>)[key];
		if (
			(type === "string" && typeof value === "string") ||
			(type === "boolean" && typeof value === "boolean") ||
			(type === "number" && typeof value === "number" && Number.isFinite(value))
		) {
			out[key] = value;
		}
	}
	return out as ModelCapability["compat"];
}

function rawThinkingLevelMap(entry: OpenAIModelEntry): ThinkingLevelMap | undefined {
	const raw: unknown = entry.meta?.llamaswap?.thinkingLevelMap;
	if (!isPlainObject(raw)) return undefined;
	const out: Record<string, string | null> = {};
	for (const level of CANONICAL_LEVELS) {
		const value = raw[level];
		if (value === null) out[level] = null;
		else if (typeof value === "string" && value.length > 0) out[level] = value;
	}
	return Object.keys(out).length > 0 ? (out as ThinkingLevelMap) : undefined;
}

function reasoningAdvertised(entry: OpenAIModelEntry): boolean {
	const value: unknown = entry.meta?.llamaswap?.reasoning;
	return (
		value === true ||
		value === false ||
		(isPlainObject(value) && (typeof value.supported === "boolean" || Array.isArray(value.efforts)))
	);
}

export function capabilityOf(entry: OpenAIModelEntry, baseUrl: string): ModelCapability {
	const model = chatModel(entry, baseUrl);
	const fields = extractFromEntry(entry).discoveredCanonical ?? {};
	return {
		id: model.id,
		name: model.name,
		api: model.api,
		reasoning: model.reasoning,
		input: [...model.input],
		contextWindow: model.contextWindow,
		maxTokens: model.maxTokens,
		...(model.thinkingLevelMap !== undefined
			? { thinkingLevelMap: model.thinkingLevelMap as ModelCapability["thinkingLevelMap"] }
			: {}),
		...(model.compat !== undefined ? { compat: publicCompat(model.compat) } : {}),
		discovered: {
			reasoning: reasoningAdvertised(entry),
			input: fields.input !== undefined,
			contextWindow: fields.contextWindow !== undefined,
			maxTokens: fields.maxTokens !== undefined,
			thinkingLevelMap: model.thinkingLevelMap !== undefined,
			compat: model.compat !== undefined,
		},
	};
}

export function chatModel(entry: OpenAIModelEntry, baseUrl: string): ChatModel {
	const discovered = extractFromEntry(entry);
	const fields = discovered.discoveredCanonical ?? {};
	const contextWindow = fields.contextWindow ?? DEFAULT_LIMITS.contextWindow;
	const maxTokens = Math.max(1, Math.min(fields.maxTokens ?? DEFAULT_LIMITS.maxTokens, contextWindow));
	// Pi Roam 1.10 lists the standard levels; keep each server mapping and its explicit unsupported entries.
	const thinkingLevelMap = rawThinkingLevelMap(entry) ?? fields.thinkingLevelMap;
	return {
		id: entry.id,
		name: discovered.name ?? entry.id,
		provider: PROVIDER_TYPE,
		api: "openai-completions",
		baseUrl,
		contextWindow,
		maxTokens,
		reasoning: fields.reasoning ?? false,
		input: fields.input ?? ["text"],
		...(thinkingLevelMap !== undefined ? { thinkingLevelMap } : {}),
		cost: ZERO_COST,
		...(fields.compat !== undefined ? { compat: fields.compat } : {}),
	};
}
