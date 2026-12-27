import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, defineFacet, type InputOf, Translations } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import type { MakeState } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import type { ModelspokeProvider } from "../contract.ts";
import { ProviderMake } from "../make.tsx";
import { messages } from "../messages.ts";

const pi = ids.workspace("pi");
const translations = defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
});

let page: PageStandIns;
let state: MakeState<InputOf<typeof ModelspokeProvider>> | undefined;

beforeEach(async () => {
	state = undefined;
	page = await pageStandIns(
		{
			builtIns: ["things", "transcript", "mentions", "preferences"],
			facets: [{ name: "modelspoke.roam", facet: translations }],
		},
		context,
	);
	page.render(
		<ProviderMake
			workspace={pi}
			blocked={false}
			onState={(next) => {
				state = next;
			}}
		/>,
	);
});

afterEach(() => page.close(context));

it("reports a normalized ready connection from the make form", async () => {
	const name = await page.screen.findByRole("textbox", { name: /Provider name/ });
	const address = await page.screen.findByRole("textbox", { name: /OpenAI API base URL/ });
	await page.user.type(name, "Local test");
	await page.user.type(address, "http://localhost:8080");
	await waitFor(() => assert.equal(state?.kind, "ready"));
	const ready = state;
	assert.ok(ready?.kind === "ready");
	assert.equal(ready.name, "Local test");
	assert.deepEqual(ready.input.connection, {
		name: "Local test",
		baseUrl: "http://localhost:8080/v1",
		allowHttp: false,
	});
	assert.deepEqual(page.errors, []);
});
