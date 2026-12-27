import assert from "node:assert/strict";
import { it } from "node:test";
import { normalizeContext } from "@earendil-works/pi-ai/utils/transcript";
import { openAICompletionsApi } from "@earendil-works/pi-roam/v1/worker";
import { chatModel } from "../model.ts";
import type { OpenAIModelEntry } from "../vendor/modelspoke/discovery/types.ts";

it("sends the discovered wire effort for a Pi thinking level", async (t) => {
	const entry: OpenAIModelEntry = {
		id: "mistral",
		context_length: 524288,
		meta: {
			llamaswap: {
				reasoning: { supported: true },
				thinkingLevelMap: { minimal: "low", low: "low", medium: "high", high: "high" },
				maxTokens: 4096,
				compat: { supportsReasoningEffort: true, thinkingFormat: "openai" },
			},
		},
	};
	const model = chatModel(entry, "http://localhost:8080/v1");
	let request: Record<string, unknown> | undefined;
	t.mock.method(globalThis, "fetch", async (_input: string | URL | Request, init?: RequestInit) => {
		request = JSON.parse(String(init?.body)) as Record<string, unknown>;
		const completion = {
			id: "chatcmpl-test",
			object: "chat.completion",
			created: 1,
			model: "mistral",
			choices: [{ index: 0, delta: { role: "assistant", content: "ok" }, finish_reason: "stop" }],
			usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
		};
		return new Response(`data: ${JSON.stringify(completion)}\n\ndata: [DONE]\n\n`, {
			status: 200,
			headers: { "content-type": "text/event-stream" },
		});
	});
	const events = openAICompletionsApi().streamSimple(
		model,
		normalizeContext({ messages: [{ role: "user", content: "hello", timestamp: 1 }] }),
		{ apiKey: "test-key", reasoning: "minimal" },
	);
	for await (const event of events) void event;
	assert.equal(request?.reasoning_effort, "low");
	assert.equal(request?.max_completion_tokens, 4096);
	assert.equal(request?.max_tokens, undefined);
});
