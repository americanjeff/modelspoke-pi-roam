import assert from "node:assert/strict";
import { it } from "node:test";
import {
	type AssistantMessage,
	type AssistantMessageEvent,
	createAssistantMessageEventStream,
} from "@earendil-works/pi-roam/v1/worker";
import { chatModel } from "../model.ts";
import { withRedactedErrors } from "../redaction.ts";

const model = chatModel({ id: "test-model" }, "http://localhost:8080/v1");

function failure(errorMessage: string): AssistantMessage {
	return {
		role: "assistant",
		content: [],
		api: "openai-completions",
		provider: "modelspoke",
		model: model.id,
		usage: {
			input: 0,
			output: 0,
			cacheRead: 0,
			cacheWrite: 0,
			totalTokens: 0,
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
		},
		stopReason: "error",
		errorMessage,
		timestamp: 1,
	};
}

async function collect(stream: ReturnType<typeof withRedactedErrors>): Promise<AssistantMessageEvent[]> {
	const events: AssistantMessageEvent[] = [];
	for await (const event of stream) events.push(event);
	return events;
}

function errorOf(events: readonly AssistantMessageEvent[]): AssistantMessage {
	const event = events.find((candidate) => candidate.type === "error");
	assert.ok(event?.type === "error");
	return event.error;
}

it("removes an echoed API key from an upstream stream error", async () => {
	const inner = createAssistantMessageEventStream();
	inner.push({ type: "error", reason: "error", error: failure("upstream rejected sk-test-secret") });
	inner.end(failure("upstream rejected sk-test-secret"));
	const events = await collect(withRedactedErrors(model, { apiKey: "sk-test-secret" }, () => inner));
	assert.equal(errorOf(events).errorMessage, "upstream rejected [redacted]");
	assert.ok(!JSON.stringify(events).includes("sk-test-secret"));
});

it("removes echoed header credentials and withholds short secrets", async () => {
	const header = createAssistantMessageEventStream();
	header.push({
		type: "error",
		reason: "error",
		error: failure("Authorization: Bearer header-secret"),
	});
	header.end(failure("Authorization: Bearer header-secret"));
	const headerEvents = await collect(
		withRedactedErrors(model, { headers: { Authorization: "Bearer header-secret" } }, () => header),
	);
	assert.ok(!JSON.stringify(headerEvents).includes("header-secret"));

	const short = createAssistantMessageEventStream();
	short.push({ type: "error", reason: "error", error: failure("bad abc") });
	short.end(failure("bad abc"));
	const shortEvents = await collect(withRedactedErrors(model, { apiKey: "abc" }, () => short));
	assert.ok(!JSON.stringify(shortEvents).includes("bad abc"));
	assert.match(errorOf(shortEvents).errorMessage ?? "", /isn't shown/);
});

it("removes an echoed key when stream setup fails", async () => {
	const events = await collect(
		withRedactedErrors(model, { apiKey: "setup-secret" }, () => {
			throw new Error("setup quoted setup-secret");
		}),
	);
	assert.equal(errorOf(events).errorMessage, "setup quoted [redacted]");
	assert.ok(!JSON.stringify(events).includes("setup-secret"));
});
