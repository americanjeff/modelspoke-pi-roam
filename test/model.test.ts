import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { capabilityOf, chatModel } from "../model.ts";
import type { OpenAIModelEntry } from "../vendor/modelspoke/discovery/types.ts";

const reasoningEntry: OpenAIModelEntry = {
	id: "mistral",
	name: "fallback name",
	context_length: 524288,
	architecture: { input_modalities: ["image"] },
	meta: {
		llamaswap: {
			name: "Mistral 5 Nano (vagus)",
			reasoning: { supported: true, efforts: ["low", "high", "max"] },
			thinkingLevelMap: {
				minimal: "low",
				low: "low",
				medium: "high",
				high: "high",
				xhigh: "max",
				max: "max",
			},
			maxTokens: 4096,
			compat: { supportsReasoningEffort: true, thinkingFormat: "openai" },
		},
	},
};

describe("modelspoke discovery mapping", () => {
	it("maps reasoning, modalities, limits, compatibility, and the server effort map", () => {
		const model = chatModel(reasoningEntry, "http://localhost:8080/v1");
		assert.equal(model.id, "mistral");
		assert.equal(model.name, "Mistral 5 Nano (vagus)");
		assert.equal(model.reasoning, true);
		assert.deepEqual(model.input, ["text", "image"]);
		assert.equal(model.contextWindow, 524288);
		assert.equal(model.maxTokens, 4096);
		assert.deepEqual(model.thinkingLevelMap, {
			minimal: "low",
			low: "low",
			medium: "high",
			high: "high",
			xhigh: "max",
			max: "max",
		});
		assert.equal(model.compat?.supportsReasoningEffort, true);
		assert.equal(model.compat?.thinkingFormat, "openai");
		assert.equal(model.compat?.maxTokensField, undefined);
	});

	it("uses conservative defaults for a bare OpenAI entry", () => {
		const model = chatModel({ id: "plain" }, "https://models.example.org/v1");
		assert.equal(model.reasoning, false);
		assert.deepEqual(model.input, ["text"]);
		assert.equal(model.contextWindow, 131072);
		assert.equal(model.maxTokens, 8192);
		assert.equal(model.thinkingLevelMap, undefined);
		assert.equal(model.compat, undefined);
		assert.deepEqual(model.cost, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
	});

	it("exposes discovered capabilities separately from fallback values", () => {
		const discovered = capabilityOf(reasoningEntry, "http://localhost:8080/v1");
		assert.equal(discovered.contextWindow, 524288);
		assert.equal(discovered.maxTokens, 4096);
		assert.deepEqual(discovered.discovered, {
			reasoning: true,
			input: true,
			contextWindow: true,
			maxTokens: true,
			thinkingLevelMap: true,
			compat: true,
		});
		const bare = capabilityOf({ id: "plain" }, "https://models.example.org/v1");
		assert.equal(bare.contextWindow, 131072);
		assert.equal(bare.maxTokens, 8192);
		assert.deepEqual(bare.discovered, {
			reasoning: false,
			input: false,
			contextWindow: false,
			maxTokens: false,
			thinkingLevelMap: false,
			compat: false,
		});
	});

	it("marks an explicit non-reasoning declaration as discovered", () => {
		const capability = capabilityOf(
			{ id: "plain", meta: { llamaswap: { reasoning: false } } },
			"http://localhost:8080/v1",
		);
		assert.equal(capability.reasoning, false);
		assert.equal(capability.discovered.reasoning, true);
	});

	it("does not expose unknown or credential-like metadata", () => {
		const malicious = {
			id: "safe-model",
			meta: {
				llamaswap: {
					thinkingLevelMap: { low: "low", apiKey: "sk-not-for-the-catalog" },
					compat: {
						supportsReasoningEffort: true,
						supportsStore: "not-a-boolean",
						vllmPriority: 7,
						apiKey: "sk-not-for-the-catalog",
						nested: { secret: "sk-not-for-the-catalog" },
					},
				},
			},
		} as unknown as OpenAIModelEntry;
		const capability = capabilityOf(malicious, "http://localhost:8080/v1");
		assert.deepEqual(capability.thinkingLevelMap, { low: "low" });
		assert.deepEqual(capability.compat, { supportsReasoningEffort: true, vllmPriority: 7 });
		assert.ok(!JSON.stringify(capability).includes("sk-not-for-the-catalog"));
		assert.ok(!JSON.stringify(capability).includes("apiKey"));
	});

	it("preserves explicit unsupported levels for Pi's clamping", () => {
		const model = chatModel(
			{ id: "partial", meta: { llamaswap: { reasoning: true, thinkingLevelMap: { low: "low", medium: null } } } },
			"http://localhost:8080/v1",
		);
		assert.deepEqual(model.thinkingLevelMap, { low: "low", medium: null });
	});
});
