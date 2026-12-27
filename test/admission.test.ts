import assert from "node:assert/strict";
import { it } from "node:test";
import type { AdmitSelf, PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { ModelProvider } from "@earendil-works/pi-roam/v1/providers";
import { Gives } from "@earendil-works/pi-roam/v1/server";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { admitCapabilities } from "../capabilities.server.ts";
import { ModelspokeProvider } from "../contract.ts";

const workspace = ids.workspace("pi");
const provider = ids.thing("provider", ModelspokeProvider);
const principal: PiRoamPrincipal = { kind: "person", person: ids.person("anna"), name: "Anna" };

function decision(answers: Record<string, { kind: string; ticks: readonly string[]; implements: string }>) {
	const self = {
		get(contract: unknown) {
			assert.equal(contract, Gives);
			return { answers: { value: answers } };
		},
		derive(sources: readonly { value: unknown }[], compute: (values: unknown[]) => unknown) {
			return { value: compute(sources.map((source) => source.value)) };
		},
	} as unknown as AdmitSelf;
	return admitCapabilities({ workspace, thing: provider }, principal, self).value;
}

it("admits a caller with Read on the requested provider", () => {
	const result = decision({
		[provider]: { kind: ModelspokeProvider.name, ticks: ["read"], implements: ModelProvider.name },
	});
	assert.equal(result.kind, "allow");
});

it("denies a caller without Read on the requested provider", () => {
	assert.equal(decision({}).kind, "deny");
	assert.equal(
		decision({ [provider]: { kind: ModelspokeProvider.name, ticks: [], implements: ModelProvider.name } }).kind,
		"deny",
	);
	assert.equal(
		decision({ [provider]: { kind: "another.kind", ticks: ["read"], implements: ModelProvider.name } }).kind,
		"deny",
	);
	assert.equal(
		decision({ [provider]: { kind: ModelspokeProvider.name, ticks: ["read"], implements: "another.interface" } })
			.kind,
		"deny",
	);
});
