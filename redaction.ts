import {
	type Api,
	type AssistantMessageEvent,
	type AssistantMessageEventStream,
	lazyStream,
	type Model,
	type StreamOptions,
} from "@earendil-works/pi-roam/v1/worker";

const SECRET_MIN = 4;
const WITHHELD = "The provider refused the request. Its answer isn't shown: it could quote a configured key or header.";
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters make a header value unsafe to echo.
const UNSENDABLE = /[\u0000-\u0008\u000a-\u001f\u007f]|[^\u0000-\u00ff]/;

type Secrets = { readonly values: readonly string[]; readonly unsafe: boolean };

function secretsOf(options: StreamOptions | undefined): Secrets {
	const given = [
		...(options?.apiKey === undefined || options.apiKey === "not-needed" ? [] : [options.apiKey]),
		...Object.values(options?.headers ?? {}).filter((value): value is string => typeof value === "string"),
	].filter((value) => value.length > 0);
	const values = new Set<string>();
	let unsafe = false;
	for (const value of given) {
		if (UNSENDABLE.test(value)) unsafe = true;
		for (const form of [value, value.trim()]) {
			if (form.length < SECRET_MIN) unsafe = true;
			else values.add(form);
		}
	}
	return { values: [...values].sort((a, b) => b.length - a.length), unsafe };
}

function redactText(text: string, secrets: Secrets): string {
	if (secrets.unsafe) return WITHHELD;
	if (secrets.values.length === 0) return text;
	let clean = text;
	for (const secret of secrets.values) clean = clean.replaceAll(secret, "[redacted]");
	clean = clean.replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
	return clean.replace(/(authorization"?\s*[:=]\s*"?)(?!Bearer \[redacted\])[^\s",}]+/gi, "$1[redacted]");
}

function redactedError(error: unknown, secrets: Secrets): unknown {
	const text = error instanceof Error ? error.message : String(error);
	const clean = redactText(text, secrets);
	if (clean === text) return error;
	if (error instanceof Error) {
		const next = new Error(clean);
		next.name = error.name;
		return next;
	}
	return new Error(clean);
}

async function* redactEvents(
	events: AssistantMessageEventStream,
	options: StreamOptions | undefined,
): AsyncGenerator<AssistantMessageEvent> {
	const secrets = secretsOf(options);
	try {
		for await (const event of events) {
			if (event.type !== "error" || event.error.errorMessage === undefined) {
				yield event;
				continue;
			}
			const clean = redactText(event.error.errorMessage, secrets);
			yield clean === event.error.errorMessage
				? event
				: { ...event, error: { ...event.error, errorMessage: clean } };
		}
	} catch (error) {
		throw redactedError(error, secrets);
	}
}

export function withRedactedErrors(
	model: Model<Api>,
	options: StreamOptions | undefined,
	run: () => AssistantMessageEventStream,
): AssistantMessageEventStream {
	return lazyStream(
		model,
		async () => {
			try {
				return redactEvents(run(), options);
			} catch (error) {
				throw redactedError(error, secretsOf(options));
			}
		},
		undefined,
		options?.signal,
	);
}
