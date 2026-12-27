import {
	type Admission,
	type AdmitSelf,
	allow,
	deny,
	type PiRoamPrincipal,
	type ThingId,
	type Watchable,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { ModelProvider } from "@earendil-works/pi-roam/v1/providers";
import { callerOfPrincipal, givesTo } from "@earendil-works/pi-roam/v1/server";
import { ModelspokeProvider } from "./contract.ts";

const NOT_LET_IN: Admission<never> = deny("modelspoke: no model capabilities to read here");
const ADMITTED = allow({});

export function admitCapabilities(
	{ workspace, thing }: { readonly workspace: WorkspaceId; readonly thing: ThingId },
	principal: PiRoamPrincipal,
	self: AdmitSelf,
): Watchable<Admission<object>> {
	const answers = givesTo(self, workspace, callerOfPrincipal(principal));
	return self.derive([answers], ([given]) => {
		const seen = Object.hasOwn(given, thing) ? given[thing] : undefined;
		if (
			seen === undefined ||
			seen.kind !== ModelspokeProvider.name ||
			seen.implements !== ModelProvider.name ||
			!seen.ticks.includes("read")
		) {
			return NOT_LET_IN;
		}
		return ADMITTED;
	});
}
