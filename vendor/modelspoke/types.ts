import type { OpenAICompletionsCompat, ThinkingLevelMap as PiThinkingLevelMap } from "@earendil-works/pi-ai";
import type { LlamaSwapMeta } from "./discovery/types.ts";

export type {
	LlamaSwapMeta,
	ModelArchitecture,
	ModelCapabilities,
	ModelMeta,
	ModelStatus,
	OpenAIModelEntry,
	OpenAIModelsListResponse,
} from "./discovery/types.ts";

export type ModelModality = "text" | "image";
export type Compat = OpenAICompletionsCompat;
export type ThinkingLevelMap = PiThinkingLevelMap;

export interface CanonicalModelFields {
	input?: ModelModality[];
	reasoning?: boolean;
	contextWindow?: number;
	maxTokens?: number;
	thinkingLevelMap?: ThinkingLevelMap;
	compat?: Compat;
}

export interface DiscoveryModelInfo {
	id: string;
	name?: string;
	discoveredCanonical?: CanonicalModelFields;
	rawMeta?: LlamaSwapMeta;
}
