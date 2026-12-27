import {
	arr,
	bool,
	nul,
	num,
	obj,
	opt,
	Server,
	type Static,
	str,
	ThingId,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { roamPlugin } from "./plugin.ts";

const LevelValue = union([str(), nul()]);
const ThinkingLevelMapView = obj({
	off: opt(LevelValue),
	minimal: opt(LevelValue),
	low: opt(LevelValue),
	medium: opt(LevelValue),
	high: opt(LevelValue),
	xhigh: opt(LevelValue),
	max: opt(LevelValue),
});

const CompatibilityFields = obj({
	supportsStore: opt(bool()),
	supportsDeveloperRole: opt(bool()),
	supportsReasoningEffort: opt(bool()),
	supportsUsageInStreaming: opt(bool()),
	supportsFinishReason: opt(bool()),
	maxTokensField: opt(str()),
	requiresToolResultName: opt(bool()),
	requiresAssistantAfterToolResult: opt(bool()),
	requiresNonNullAssistantContent: opt(bool()),
	requiresToolsWithToolHistory: opt(bool()),
	requiresThinkingAsText: opt(bool()),
	requiresReasoningContentOnAssistantMessages: opt(bool()),
	thinkingFormat: opt(str()),
	supportsStrictMode: opt(bool()),
	supportsOpenAIGrammarTools: opt(bool()),
	supportsMidConvoSystemMessages: opt(bool()),
	supportsMidConvoToolAdditions: opt(bool()),
	supportsThinkingTokenBudget: opt(bool()),
	thinkingTokenBudgetField: opt(str()),
	cacheControlFormat: opt(str()),
	sendSessionAffinityHeaders: opt(bool()),
	sessionAffinityFormat: opt(str()),
	supportsLongCacheRetention: opt(bool()),
	promptCacheKeyMode: opt(str()),
	vllmPriority: opt(num()),
	zaiToolStream: opt(bool()),
});

export const DiscoveredFields = obj({
	reasoning: bool(),
	input: bool(),
	contextWindow: bool(),
	maxTokens: bool(),
	thinkingLevelMap: bool(),
	compat: bool(),
});

export const ModelCapability = obj({
	id: str(),
	name: str(),
	api: str(),
	reasoning: bool(),
	input: arr(str()),
	contextWindow: num(),
	maxTokens: num(),
	thinkingLevelMap: opt(ThinkingLevelMapView),
	compat: opt(CompatibilityFields),
	discovered: DiscoveredFields,
});

export type ModelCapability = Static<typeof ModelCapability>;

export const ModelspokeCapabilities = roamPlugin.remote("model-capabilities", {
	version: 1,
	params: { workspace: WorkspaceId, thing: ThingId },
	hostAddress: () => Server(),
	admission: obj({}),
	state: { capabilities: arr(ModelCapability) },
});
