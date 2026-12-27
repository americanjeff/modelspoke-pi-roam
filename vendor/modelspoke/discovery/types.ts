import type { OpenAICompletionsCompat, ThinkingLevelMap as PiThinkingLevelMap } from "@earendil-works/pi-ai";

export type ModelCompat = OpenAICompletionsCompat;
export type ThinkingLevelMap = PiThinkingLevelMap;

export interface ModelCapabilities {
	function_calling?: boolean;
	vision?: boolean;
	[key: string]: unknown;
}

export interface ModelArchitecture {
	input_modalities?: string[];
	output_modalities?: string[];
	modality?: string;
}

export interface ModelStatus {
	value?: string;
}

export interface LlamaSwapMeta {
	type?: string;
	name?: string;
	reasoning?: boolean | { supported?: boolean; efforts?: string[] };
	maxTokens?: number;
	thinkingLevelMap?: ThinkingLevelMap;
	compat?: ModelCompat;
	[key: string]: unknown;
}

export interface ModelMeta {
	llamaswap?: LlamaSwapMeta;
	n_ctx?: number;
	[key: string]: unknown;
}

export interface OpenAIModelEntry {
	id: string;
	name?: string;
	context_length?: number;
	max_context_length?: number;
	context_window?: number;
	max_model_len?: number;
	output_length?: number;
	max_tokens?: number;
	capabilities?: ModelCapabilities;
	supported_parameters?: string[];
	architecture?: ModelArchitecture;
	meta?: ModelMeta;
	status?: ModelStatus;
	[key: string]: unknown;
}

export interface OpenAIModelsListResponse {
	object?: string;
	data: OpenAIModelEntry[];
}
