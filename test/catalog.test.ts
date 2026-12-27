import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fetchCatalog, normalizedBaseUrl, permitsKey } from "../catalog.ts";

describe("catalog URLs", () => {
	it("normalizes a host to /v1 and preserves a proxy path", () => {
		assert.equal(normalizedBaseUrl("http://localhost:8080"), "http://localhost:8080/v1");
		assert.equal(normalizedBaseUrl("https://models.example.org/api"), "https://models.example.org/api/v1");
		assert.equal(normalizedBaseUrl("https://models.example.org/v1/"), "https://models.example.org/v1");
	});

	it("rejects credentials, queries, fragments, and unsupported protocols", () => {
		for (const value of [
			"https://user:pass@models.example.org",
			"https://models.example.org/v1?query=secret",
			"https://models.example.org/v1#secret",
			"file:///tmp/models",
		]) {
			assert.throws(() => normalizedBaseUrl(value));
		}
	});

	it("only permits HTTP without an explicit trusted-network opt-in", () => {
		assert.equal(permitsKey("https://models.example.org/v1", false), true);
		assert.equal(permitsKey("http://localhost:8080/v1", false), true);
		assert.equal(permitsKey("http://cortex:8080/v1", false), false);
		assert.equal(permitsKey("http://cortex:8080/v1", true), true);
	});
});

describe("catalog fetching", () => {
	it("sends the bearer key, rejects redirects, and filters non-chat entries", async (t) => {
		const calls: Array<{ url: string; init?: RequestInit }> = [];
		t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
			calls.push({ url: String(input), init });
			return new Response(
				JSON.stringify({
					data: [
						{ id: "chat" },
						{ id: "chat" },
						{ id: "embedding", capabilities: { embeddings: true } },
						{ id: "decisions", architecture: { output_modalities: ["decisions"] } },
						{ id: "not valid" },
					],
				}),
				{ status: 200, headers: { "content-type": "application/json" } },
			);
		});
		const entries = await fetchCatalog({ baseUrl: "http://localhost:8080", key: "test-key" });
		assert.deepEqual(
			entries.map((entry) => entry.id),
			["chat"],
		);
		assert.equal(calls.length, 1);
		assert.equal(calls[0]?.url, "http://localhost:8080/v1/models");
		assert.equal(calls[0]?.init?.redirect, "error");
		assert.equal(new Headers(calls[0]?.init?.headers).get("authorization"), "Bearer test-key");
	});

	it("rejects a key echoed anywhere in catalog metadata", async (t) => {
		t.mock.method(
			globalThis,
			"fetch",
			async () =>
				new Response(JSON.stringify({ data: [{ id: "safe", name: "sk-test-secret" }] }), {
					status: 200,
					headers: { "content-type": "application/json" },
				}),
		);
		await assert.rejects(
			fetchCatalog({ baseUrl: "http://localhost:8080", key: "sk-test-secret" }),
			/credential data/,
		);
	});

	it("does not put upstream response bodies in catalog errors", async (t) => {
		t.mock.method(globalThis, "fetch", async () => new Response("secret upstream body", { status: 500 }));
		await assert.rejects(fetchCatalog({ baseUrl: "http://localhost:8080" }), (error: unknown) => {
			assert.ok(error instanceof Error);
			assert.equal(error.message, "Server returned HTTP 500");
			assert.ok(!error.message.includes("secret upstream body"));
			return true;
		});
	});
});
