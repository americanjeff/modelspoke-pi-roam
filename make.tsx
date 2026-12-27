import type { InputOf } from "@earendil-works/pi-roam/v1";
import type { AttemptId } from "@earendil-works/pi-roam/v1/auth";
import {
	InputRow,
	type MakeProps,
	RowList,
	SwitchRow,
	useMakeState,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { SignInForm } from "@earendil-works/pi-roam/v1/web/auth";
import { useState } from "react";
import { normalizedBaseUrl, permitsKey } from "./catalog.ts";
import { API_KEY_FLOW, type ModelspokeProvider } from "./contract.ts";
import { messages } from "./messages.ts";

export function ProviderMake({ onState, blocked, prefill }: MakeProps<InputOf<typeof ModelspokeProvider>>) {
	const { t } = useMessages(messages);
	const [name, setName] = useState(prefill?.connection?.name ?? "");
	const [address, setAddress] = useState(prefill?.connection?.baseUrl ?? "");
	const [allowHttp, setHttp] = useState(prefill?.connection?.allowHttp ?? false);
	const [withKey, setWithKey] = useState(false);
	const [attempt, setAttempt] = useState<AttemptId>();
	let baseUrl: string | undefined;
	try {
		baseUrl = normalizedBaseUrl(address);
	} catch {
		baseUrl = undefined;
	}

	useMakeState(onState, () => {
		const providerName = name.trim();
		if (!providerName) return { kind: "missing", line: t("nameRequired") };
		if (baseUrl === undefined) return { kind: "missing", line: t("checkAddress") };
		if (!permitsKey(baseUrl, allowHttp)) return { kind: "missing", line: t("requireHttps") };
		if (withKey && attempt === undefined) return { kind: "missing", line: t("finishSignIn") };
		return {
			kind: "ready",
			name: providerName,
			input: {
				connection: { name: providerName, baseUrl, allowHttp },
				...(withKey && attempt !== undefined ? { attempt } : {}),
			},
		};
	}, [allowHttp, attempt, baseUrl, name, t, withKey]);

	return (
		<div inert={blocked}>
			<RowList>
				<InputRow
					label={t("name")}
					description={t("nameHint")}
					value={name}
					onChange={setName}
					placeholder="Local llama-swap"
				/>
				<InputRow
					label={t("address")}
					description={t("addressHint")}
					value={address}
					onChange={(value) => {
						setAddress(value);
						setAttempt(undefined);
					}}
					placeholder="http://localhost:8080/v1"
				/>
				<SwitchRow
					label={t("keyOption")}
					checked={withKey}
					onChange={(value) => {
						setWithKey(value);
						setAttempt(undefined);
					}}
				/>
				{baseUrl?.startsWith("http:") && !permitsKey(baseUrl, false) ? (
					<SwitchRow label={t("allowHttp")} checked={allowHttp} onChange={setHttp} />
				) : null}
			</RowList>
			{withKey && baseUrl && permitsKey(baseUrl, allowHttp) ? (
				<SignInForm
					key={address}
					flow={API_KEY_FLOW}
					name={name.trim() || t("kindTitle")}
					onDone={setAttempt}
					onUndone={() => setAttempt(undefined)}
					press="choices"
				/>
			) : null}
		</div>
	);
}
