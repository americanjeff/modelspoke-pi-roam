import {
	arr,
	type Ctx,
	type EpochMs,
	type FacetHost,
	type FacetSelf,
	invalid,
	type JsonValue,
	method,
	obj,
	opt,
	type PersonId,
	type PiRoamPrincipal,
	ThingId,
	unknown,
	uuidv7,
} from "@earendil-works/pi-roam/v1";
import type { AttemptId } from "@earendil-works/pi-roam/v1/auth";
import {
	ModelId,
	ModelProviderInfo,
	ModelsRefreshedAt,
	PromptCache,
	RequestAuth,
} from "@earendil-works/pi-roam/v1/providers";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { CredentialFlows, saveSignInCredential } from "@earendil-works/pi-roam/v1/server/auth";
import {
	type ModelDefinitionSource,
	ModelRows,
	modelDefinition,
	modelInfo,
	modelRows,
	setPromptCache,
} from "@earendil-works/pi-roam/v1/server/providers";
import { Secrets, withSecret } from "@earendil-works/pi-roam/v1/server/secrets";
import { admitCapabilities } from "./capabilities.server.ts";
import { ModelCapability, ModelspokeCapabilities } from "./capabilities.ts";
import { fetchCatalog, normalizedBaseUrl, permitsKey } from "./catalog.ts";
import { API_KEY_FLOW, ModelspokeProvider, NAME, PROVIDER_TYPE } from "./contract.ts";
import { messages } from "./messages.ts";
import { type ChatModel, capabilityOf, chatModel } from "./model.ts";
import { roamPlugin } from "./plugin.ts";
import { Store, serveStore } from "./store.ts";
import { ModelspokeClientError } from "./vendor/modelspoke/discovery/client.ts";

type Listing = {
	source: string;
	models: ReadonlyMap<string, ChatModel>;
	capabilities: ReadonlyMap<string, ModelCapability>;
	at?: EpochMs;
	error?: string;
};

const Catalog = roamPlugin.local("live-models", {
	version: 1,
	params: { thing: ThingId },
	members: {
		rows: ModelRows,
		refreshed: ModelsRefreshedAt,
		info: ModelProviderInfo,
		definition: method(obj({ model: ModelId }), unknown()),
		capabilities: arr(ModelCapability),
		refresh: method(obj({})),
		authorize: method(obj({ model: opt(ModelId) }), RequestAuth),
	},
});

const Cache = roamPlugin.thingValue(ModelspokeProvider, "live-cache", {
	version: 1,
	schema: PromptCache,
	empty: { retention: "short", warm: false },
});

function parseKey(candidate: unknown): string {
	if (typeof candidate !== "string") throw invalid("args", "Enter a valid API key.");
	const key = candidate.trim();
	if (!key || key.length > 4096 || /[^\x21-\x7e]/u.test(key)) throw invalid("args", "Enter a valid API key.");
	return key;
}

function storeKey(thing: ThingId, person: PersonId, attempt: AttemptId, ctx: Ctx<PiRoamPrincipal>) {
	return saveSignInCredential(
		{ thing, person, attempt, flow: API_KEY_FLOW, binding: "unbound" },
		(value) => ({ value: parseKey(value), metadata: null }),
		ctx,
	);
}

const unavailable = () => invalid("args", "The provider is not available or is still being checked.");
const notOffered = () => invalid("args", "The model is not offered.", { message: messages.message("notOffered") });
const httpsRequired = () =>
	invalid("args", "Use HTTPS for this endpoint.", { message: messages.message("requireHttps") });

async function usingKey<T>(
	thing: ThingId,
	token: string,
	ctx: Ctx<PiRoamPrincipal>,
	run: (key?: string) => T | Promise<T>,
): Promise<T> {
	if (!token) return run();
	return withSecret(
		await ctx.get(Secrets, {}),
		{ thing, token },
		(bytes) => {
			let key: string;
			try {
				key = parseKey(JSON.parse(new TextDecoder().decode(bytes)));
			} catch {
				throw invalid("args", "The stored API key cannot be read. Set it again in Settings.");
			}
			return run(key);
		},
		ctx,
	);
}

function catalogDetails(error: unknown): string {
	if (error instanceof ModelspokeClientError && error.status !== undefined) return `HTTP ${error.status}`;
	return "Network, timeout, redirect, or invalid response.";
}

function serveCatalog(host: FacetHost<PiRoamPrincipal>) {
	host.serve(Catalog, ({ thing }, self) => {
		const store = self.get(Store, {});
		const rows = self.liveQuery(store.rows.one, { thing }, { first: 1 });
		const ready = self.derive(
			[rows],
			([
				{
					rows: [row],
				},
			]) => row ?? null,
		);
		const listing = self.writable<Listing | undefined>(undefined);
		const view = (revision: string | undefined, list: Listing | undefined) =>
			list?.source === revision ? list : undefined;
		const shown = () => view(ready.value?.revision, listing.value);
		let active: { revision: string; abort: AbortController; work: Promise<void> } | undefined;
		let lifetime: AbortSignal | undefined;

		function refresh(ctx: Ctx<PiRoamPrincipal>) {
			const row = ready.value;
			if (row === null) throw unavailable();
			if (active?.revision === row.revision && !active.abort.signal.aborted) return active.work;
			active?.abort.abort();
			const abort = new AbortController();
			const signals = [abort.signal, lifetime, ctx.abortSignal].filter(
				(signal): signal is AbortSignal => signal !== undefined,
			);
			const signal = AbortSignal.any(signals);
			const current = () => !signal.aborted && ready.value?.revision === row.revision;
			const work = usingKey(thing, row.token, ctx, (key) => {
				if (!current()) throw unavailable();
				return fetchCatalog({ baseUrl: row.connection.baseUrl, ...(key ? { key } : {}) }, signal);
			})
				.then(
					(models) => {
						if (!current()) return;
						listing.set({
							source: row.revision,
							models: new Map(models.map((entry) => [entry.id, chatModel(entry, row.connection.baseUrl)])),
							capabilities: new Map(
								models.map((entry) => [entry.id, capabilityOf(entry, row.connection.baseUrl)]),
							),
							at: Date.now() as EpochMs,
						});
					},
					(error: unknown) => {
						if (!current()) return;
						const previous = shown();
						listing.set({
							source: row.revision,
							models: previous?.models ?? new Map(),
							capabilities: previous?.capabilities ?? new Map(),
							...(previous?.at !== undefined ? { at: previous.at } : {}),
							error: catalogDetails(error),
						});
						throw invalid("args", "Could not fetch the model catalog.", {
							message: messages.message("catalogFailed"),
						});
					},
				)
				.finally(() => {
					if (active?.abort === abort) active = undefined;
				});
			active = { revision: row.revision, abort, work };
			return work;
		}

		const auto = async (ctx: Ctx<PiRoamPrincipal>) => {
			const row = ready.value;
			if (active !== undefined && (row === null || active.revision !== row.revision)) active.abort.abort();
			if (row !== null && shown() === undefined) await refresh(ctx).catch(() => undefined);
		};
		self.onLive(async (ctx) => {
			lifetime = ctx.abortSignal;
			await auto(ctx);
		});
		self.on(ready, (_change, ctx) => auto(ctx));

		return {
			rows: modelRows(
				self,
				self.derive([ready, listing], ([row, list]) =>
					[...(view(row?.revision, list)?.models.values() ?? [])].map(modelInfo),
				),
			),
			refreshed: self.derive([ready, listing], ([row, stored]): ModelsRefreshedAt => {
				const list = view(row?.revision, stored);
				return !row
					? { kind: "none" }
					: list?.at === undefined
						? { kind: "never" }
						: { kind: "refreshed", at: list.at };
			}),
			info: self.derive([ready, listing], ([row, stored]): ModelProviderInfo => {
				const list = view(row?.revision, stored);
				return {
					providerType: PROVIDER_TYPE,
					providerName: row?.connection.name ?? NAME,
					method: "api_key",
					status: row ? "signedIn" : "signInAgain",
					catalog:
						list?.error && list.at === undefined
							? { kind: "failed", message: messages.message("catalogFailed"), details: list.error }
							: { kind: "listed" },
				};
			}),
			definition: async ({ model }) => {
				const found = shown()?.models.get(model);
				return found ? modelDefinition(found) : null;
			},
			capabilities: self.derive([ready, listing], ([row, stored]) => [
				...(view(row?.revision, stored)?.capabilities.values() ?? []),
			]),
			refresh: async (_args, ctx) => {
				await refresh(ctx);
				return null;
			},
			authorize: async ({ model }, ctx) => {
				const row = ready.value;
				if (row === null || (model !== undefined && !shown()?.models.has(model))) throw notOffered();
				return usingKey(thing, row.token, ctx, (key) => {
					if (ready.value?.revision !== row.revision || (model !== undefined && !shown()?.models.has(model)))
						throw notOffered();
					return {
						auth: {
							apiKey: key ?? "not-needed",
							...(key === undefined ? { headers: { Authorization: null } } : {}),
							baseUrl: row.connection.baseUrl,
						},
						source: row.connection.name,
					};
				});
			},
		};
	});
}

export function serveModelspokeProvider(host: FacetHost<PiRoamPrincipal>, facet: FacetSelf) {
	serveStore(host);
	serveCatalog(host);
	host.serve(
		ModelspokeCapabilities,
		({ thing }, _principal, _admitted, self) => {
			const catalog = self.get(Catalog, { thing });
			return { capabilities: catalog.capabilities };
		},
		{ admit: admitCapabilities },
	);
	facet.contribute(CredentialFlows, [
		{
			flow: API_KEY_FLOW,
			methods: [{ method: "api_key", label: messages.message("apiKey") }],
			failures: "own",
			run: async (interaction) =>
				parseKey(await interaction.prompt({ type: "secret", message: "Enter your API key" })),
		},
	]);

	thingServer(host, ModelspokeProvider, {
		values: [Cache],
		making: async ({ thing, input, by }, ctx) => {
			if (by.kind !== "person" || by.person === undefined) throw unavailable();
			let connection: { name: string; baseUrl: string; allowHttp: boolean };
			const name = input.connection.name.trim();
			if (!name) throw invalid("args", "Enter a provider name.", { message: messages.message("nameRequired") });
			try {
				connection = { ...input.connection, name, baseUrl: normalizedBaseUrl(input.connection.baseUrl) };
			} catch {
				throw invalid("args", "Invalid API base URL.", { message: messages.message("checkAddress") });
			}
			if (!permitsKey(connection.baseUrl, connection.allowHttp)) throw httpsRequired();
			const revision = uuidv7();
			const token = input.attempt === undefined ? "" : (await storeKey(thing, by.person, input.attempt, ctx)).token;
			await (await ctx.get(Store, {})).make({ thing, connection, revision, token }, ctx);
		},
		deleted: async (thing, ctx) => {
			const store = await ctx.get(Store, {});
			const old = await store.read({ thing }, ctx);
			await store.remove({ thing }, ctx);
			if (old?.token)
				await (await ctx.get(Secrets, {})).remove({ thing, token: old.token }, ctx).catch(() => undefined);
		},
		implement: ({ thing, caller, self }) => {
			const store = self.get(Store, {});
			const catalog = self.get(Catalog, { thing });
			const cache = Cache.at(self, thing);
			const rows = self.liveQuery(store.rows.one, { thing }, { first: 1 });
			return {
				info: self.derive([catalog.info], ([info]) => info),
				models: self.list("models", catalog.rows).value,
				modelsRefreshedAt: self.derive([catalog.refreshed], ([time]) => time),
				connection: () =>
					self.derive(
						[rows],
						([
							{
								rows: [row],
							},
						]) => (row ? { endpoint: row.connection, hasKey: row.token !== "" } : null),
					),
				refreshModels: (_args, ctx) => catalog.refresh({}, ctx),
				authorize: (args, ctx) => catalog.authorize(args, ctx),
				signInAgain: async ({ attempt }, ctx) => {
					const old = rows.value.rows[0];
					if (caller.kind !== "person" || caller.person === undefined || old === undefined) throw unavailable();
					if (!permitsKey(old.connection.baseUrl, old.connection.allowHttp)) throw httpsRequired();
					const { token } = await storeKey(thing, caller.person, attempt, ctx);
					await store.rotate(
						{ thing, old: old.revision, connection: old.connection, revision: uuidv7(), token },
						ctx,
					);
					if (old.token)
						await (await ctx.get(Secrets, {})).remove({ thing, token: old.token }, ctx).catch(() => undefined);
					return null;
				},
				promptCache: cache.value,
				setPromptCache: (change, ctx) => setPromptCache(cache, change, ctx),
			};
		},
	});
}

export const MODELSPROKE_DEFINITIONS: ModelDefinitionSource = {
	kind: ModelspokeProvider.name,
	definition: async (thing, model, ctx) =>
		((await (await ctx.get(Catalog, { thing })).definition({ model }, ctx)) ?? undefined) as JsonValue | undefined,
	typed: async () => [],
};
