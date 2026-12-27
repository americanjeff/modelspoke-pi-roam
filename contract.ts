import { bool, editor, nul, obj, opt, str, union } from "@earendil-works/pi-roam/v1";
import { AttemptId, flowOf } from "@earendil-works/pi-roam/v1/auth";
import { ModelProvider, type ProviderTypeId } from "@earendil-works/pi-roam/v1/providers";
import { messages } from "./messages.ts";
import { roamPlugin } from "./plugin.ts";

export const NAME = "Modelspoke";
export const PROVIDER_TYPE = "modelspoke" as ProviderTypeId;

export const Connection = obj({
	name: str({ min: 1, max: 200 }),
	baseUrl: str({ min: 1, max: 2048 }),
	allowHttp: bool(),
});

const ConnectionView = union([obj({ endpoint: Connection, hasKey: bool() }), nul()]);

export const ModelspokeProvider = roamPlugin.thing("provider", {
	implements: ModelProvider,
	version: 1,
	make: { atLeast: editor, for: "people" },
	input: obj({ connection: Connection, attempt: opt(AttemptId) }),
	state: { connection: ConnectionView },
	ticks: {
		inspect: { label: messages.message("inspect"), gives: ["connection"], for: "people" },
	},
});

export const API_KEY_FLOW = flowOf(ModelspokeProvider);
