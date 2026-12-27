import { Button } from "@earendil-works/elanor-react";
import type { ThingId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ModelInfo } from "@earendil-works/pi-roam/v1/providers";
import {
	ArrowBackIcon,
	ErrorLine,
	NeurologyIcon,
	RowList,
	RowNote,
	RowSheet,
	useHeld,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { ModelspokeCapabilities } from "./capabilities.ts";
import { messages } from "./messages.ts";

const CAPABILITIES_READ = ["capabilities"] as const;

type Props = {
	readonly workspace: WorkspaceId;
	readonly thing: ThingId;
	readonly models: readonly ModelInfo[];
	readonly providerName: string;
};

export function ModelCapabilitiesRow({ workspace, thing, models, providerName }: Props) {
	const { t } = useMessages(messages);
	const [expanded, setExpanded] = useState(false);
	const [selected, setSelected] = useState<string>();

	if (!expanded) {
		return (
			<ValueRow
				data={{ "data-modelspoke-models-open": "" }}
				label={t("models")}
				value={String(models.length)}
				onChoose={() => setExpanded(true)}
			/>
		);
	}

	return (
		<RowSheet
			Icon={NeurologyIcon}
			title={t("models")}
			line={providerName}
			data={{ "data-modelspoke-models-sheet": "" }}
			onClose={() => {
				setExpanded(false);
				setSelected(undefined);
			}}
		>
			{() =>
				selected === undefined ? (
					<ModelList models={models} onChoose={setSelected} />
				) : (
					<ModelDetails
						workspace={workspace}
						thing={thing}
						model={selected}
						onBack={() => setSelected(undefined)}
					/>
				)
			}
		</RowSheet>
	);
}

function ModelList({
	models,
	onChoose,
}: {
	readonly models: readonly ModelInfo[];
	readonly onChoose: (model: string) => void;
}) {
	const { t } = useMessages(messages);
	if (models.length === 0) return <RowNote>{t("noModels")}</RowNote>;
	return (
		<RowList>
			{models.map((model) => (
				<ValueRow
					data={{ "data-modelspoke-model": model.model }}
					key={model.model}
					label={model.name}
					value={model.model}
					onChoose={() => onChoose(model.model)}
				/>
			))}
		</RowList>
	);
}

function ModelDetails({
	workspace,
	thing,
	model,
	onBack,
}: {
	readonly workspace: WorkspaceId;
	readonly thing: ThingId;
	readonly model: string;
	readonly onBack: () => void;
}) {
	const { t } = useMessages(messages);
	const hold = useHeld(ModelspokeCapabilities, { workspace, thing }, CAPABILITIES_READ);
	const capability = hold.kind === "ready" ? hold.held.data.capabilities.find((item) => item.id === model) : undefined;
	const source = (discovered: boolean) => (discovered ? t("discovered") : t("default"));
	const thinkingLevels = () => {
		if (capability?.thinkingLevelMap === undefined) return t("notAdvertised");
		const entries = Object.entries(capability.thinkingLevelMap);
		if (entries.length === 0) return t("none");
		return entries
			.map(([level, value]) => `${level}: ${value === null ? t("unsupported") : String(value)}`)
			.join(", ");
	};

	return (
		<>
			<div>
				<Button hierarchy="tertiary" iconStart={<ArrowBackIcon />} onClick={onBack}>
					{t("backToModels")}
				</Button>
			</div>
			{hold.kind === "failed" ? <ErrorLine text={hold.error} /> : null}
			{hold.kind === "unavailable" ? <RowNote>{hold.why}</RowNote> : null}
			{capability === undefined ? (
				<RowNote>{hold.kind === "ready" ? t("capabilityNotFound") : t("loadingCapabilities")}</RowNote>
			) : (
				<RowList>
					<ValueRow label={t("model")} value={capability.name} />
					<ValueRow label={t("modelId")} value={capability.id} />
					<ValueRow label={t("api")} value={capability.api} />
					<ValueRow
						data={{ "data-modelspoke-reasoning": "" }}
						description={source(capability.discovered.reasoning)}
						label={t("reasoning")}
						value={capability.reasoning ? t("yes") : t("no")}
					/>
					<ValueRow
						data={{ "data-modelspoke-input": "" }}
						description={source(capability.discovered.input)}
						label={t("input")}
						value={capability.input.join(", ")}
					/>
					<ValueRow
						data={{ "data-modelspoke-context-window": "" }}
						description={source(capability.discovered.contextWindow)}
						label={t("contextWindow")}
						value={`${capability.contextWindow.toLocaleString()} ${t("tokens")}`}
					/>
					<ValueRow
						data={{ "data-modelspoke-max-tokens": "" }}
						description={source(capability.discovered.maxTokens)}
						label={t("maxTokens")}
						value={`${capability.maxTokens.toLocaleString()} ${t("tokens")}`}
					/>
					<ValueRow
						data={{ "data-modelspoke-thinking-levels": "" }}
						description={source(capability.discovered.thinkingLevelMap)}
						label={t("thinkingLevels")}
						value={thinkingLevels()}
					/>
					<ValueRow
						data={{ "data-modelspoke-compat": "" }}
						description={capability.discovered.compat ? source(true) : t("autoDetected")}
						label={t("compatibility")}
						value={capability.compat === undefined ? t("autoDetected") : JSON.stringify(capability.compat)}
					/>
				</RowList>
			)}
		</>
	);
}
