import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { allow, constant, BACKGROUND_CONTEXT as context, defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import type { ModelInfo } from "@earendil-works/pi-roam/v1/providers";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns, type StandIn, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { ModelspokeCapabilities } from "../capabilities.ts";
import { ModelCapabilitiesRow } from "../capabilities-view.tsx";
import { ModelspokeProvider } from "../contract.ts";
import { messages } from "../messages.ts";
import { capabilityOf } from "../model.ts";

const pi = ids.workspace("pi");
const provider = ids.thing("provider", ModelspokeProvider);
const translations = defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
});

const capability = capabilityOf(
	{
		id: "mistral",
		context_length: 524288,
		architecture: { input_modalities: ["text", "image"] },
		meta: {
			llamaswap: {
				name: "Mistral 5 Nano (vagus)",
				reasoning: { supported: true },
				thinkingLevelMap: { low: "low", high: "high" },
				maxTokens: 65536,
				compat: { supportsReasoningEffort: true, thinkingFormat: "openai" },
			},
		},
	},
	"http://localhost:8080/v1",
);
const models: ModelInfo[] = [
	{
		model: "mistral" as ModelInfo["model"],
		name: capability.name,
		reasoning: true,
		contextWindow: capability.contextWindow,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	},
];
const capabilityValue = standInValue([capability]);
const capabilitiesStandIn: StandIn = {
	serve: (host) => {
		host.serve(
			ModelspokeCapabilities,
			(_params, _principal, _admitted, self) => ({ capabilities: capabilityValue.watch(self) }),
			{ admit: () => constant(allow({})) },
		);
	},
};

let page: PageStandIns;
beforeEach(async () => {
	page = await pageStandIns(
		{
			builtIns: ["things", "transcript", "mentions", "preferences"],
			facets: [{ name: "modelspoke.roam", facet: translations }],
			serve: [capabilitiesStandIn],
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [
					{
						thing: provider,
						kind: ModelspokeProvider.name,
						name: "vagus",
						ticks: ["read"],
					},
				],
			},
		},
		context,
	);
	page.render(<ModelCapabilitiesRow workspace={pi} thing={provider} models={models} providerName="vagus" />);
});
afterEach(() => page.close(context));

it("opens a model and shows its discovered capabilities read-only", async () => {
	await page.user.click(await page.screen.findByRole("button", { name: /Models/ }));
	await page.user.click(await page.screen.findByRole("button", { name: /Mistral 5 Nano/ }));
	await page.screen.findByText("524,288 tokens");
	await page.screen.findByText("65,536 tokens");
	await page.screen.findByText("text, image");
	await waitFor(() =>
		assert.ok(document.querySelector("[data-modelspoke-thinking-levels]")?.textContent?.includes("low: low")),
	);
	assert.ok(document.querySelector("[data-modelspoke-reasoning]")?.textContent?.includes("Yes"));
	assert.equal(document.querySelector("input, textarea, select"), null);
	assert.deepEqual(page.errors, []);
});
