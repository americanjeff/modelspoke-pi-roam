import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	KeyIcon,
	RowList,
	type ThingSettingsProps,
	thingPage,
	useAction,
	useMessages,
	useThing,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { SignInForm } from "@earendil-works/pi-roam/v1/web/auth";
import { ModelsRefreshedRow } from "@earendil-works/pi-roam/v1/web/providers";
import { ModelCapabilitiesRow } from "./capabilities-view.tsx";
import { permitsKey } from "./catalog.ts";
import { API_KEY_FLOW, ModelspokeProvider } from "./contract.ts";
import { ProviderMake } from "./make.tsx";
import { messages } from "./messages.ts";

const READ = ["info", "models", "modelsRefreshedAt"] as const;
const CONNECTION = ["connection"] as const;

function ModelspokeSettings({
	held,
	readOnly,
	workspace,
	thing,
}: ThingSettingsProps<typeof ModelspokeProvider, typeof READ>) {
	const { t } = useMessages(messages);
	const { info, models, modelsRefreshedAt } = held.data;
	const manage = readOnly ? undefined : held.can.manage;
	const refresh = useAction(manage);
	const signIn = useAction(manage);
	const hold = useThing(ModelspokeProvider, workspace, manage ? thing : undefined, CONNECTION);
	const connection = hold.kind === "ready" ? hold.held.data.connection : null;
	return (
		<>
			<RowList>
				{connection ? <ValueRow label={t("name")} value={connection.endpoint.name} /> : null}
				{connection ? <ValueRow label={t("address")} value={connection.endpoint.baseUrl} /> : null}
				{connection ? <ValueRow label={t("apiKey")} value={t(connection.hasKey ? "keySaved" : "noKey")} /> : null}
				<ModelCapabilitiesRow
					workspace={workspace}
					thing={thing}
					models={models.rows}
					providerName={info.providerName}
				/>
				<ModelsRefreshedRow
					refreshedAt={modelsRefreshedAt}
					refresh={
						!manage
							? undefined
							: { run: () => void refresh.run((ctx) => manage.refreshModels({}, ctx)), pending: refresh.pending }
					}
				/>
			</RowList>
			{info.catalog.kind === "failed" ? <output>{info.catalog.details}</output> : null}
			<ErrorLine text={refresh.error} />
			{manage && connection && permitsKey(connection.endpoint.baseUrl, connection.endpoint.allowHttp) ? (
				<SignInForm
					flow={API_KEY_FLOW}
					name={info.providerName}
					label={t("changeKey")}
					Icon={KeyIcon}
					press="row"
					onDone={(attempt) => void signIn.run((ctx) => manage.signInAgain({ attempt }, ctx))}
				/>
			) : null}
			<ErrorLine text={signIn.error} />
		</>
	);
}

export default defineFacet((_host, self) => {
	thingPage(self, ModelspokeProvider, {
		title: messages.message("kindTitle"),
		icon: KeyIcon,
		views: [],
		configuration: true,
		make: { component: ProviderMake },
		settings: { component: ModelspokeSettings, read: READ },
	});
	self.contribute(Translations, messages.translations);
});
