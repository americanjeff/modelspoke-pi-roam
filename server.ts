import { defineFacet } from "@earendil-works/pi-roam/v1";
import { ModelDefinitions } from "@earendil-works/pi-roam/v1/server/providers";
import { MODELSPROKE_DEFINITIONS, serveModelspokeProvider } from "./live.ts";

export default defineFacet((host, facet) => {
	serveModelspokeProvider(host, facet);
	facet.contribute(ModelDefinitions, [MODELSPROKE_DEFINITIONS]);
});
