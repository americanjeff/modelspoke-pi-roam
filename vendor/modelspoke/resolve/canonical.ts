import type { ModelThinkingLevel } from "@earendil-works/pi-ai";
import type { CanonicalModelFields, Compat, ModelModality, ThinkingLevelMap } from "../types.ts";

export const NO_THINKING_LEVELS = "none";
export const CANONICAL_LEVELS: readonly ModelThinkingLevel[] = [
	"off",
	"minimal",
	"low",
	"medium",
	"high",
	"xhigh",
	"max",
];

const MODALITY_ORDER: readonly ModelModality[] = ["text", "image"];

export function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveInt(value: unknown): value is number {
	return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function canonicalizeThinkingLevelMap(raw: unknown): ThinkingLevelMap | undefined {
	if (raw === NO_THINKING_LEVELS) return {};
	if (!isPlainObject(raw)) return undefined;
	const acc: Record<string, string> = {};
	for (const level of CANONICAL_LEVELS) {
		const value = raw[level];
		if (typeof value === "string" && value.length > 0) acc[level] = value;
	}
	for (const [level, value] of Object.entries(raw)) {
		if (acc[level] === undefined && value !== null && typeof value === "string" && value.length > 0) {
			acc[level] = value;
		}
	}
	return Object.keys(acc).length > 0 ? (acc as ThinkingLevelMap) : undefined;
}

export function canonicalizeFields(raw: unknown): CanonicalModelFields | undefined {
	if (!isPlainObject(raw)) return undefined;
	const out: CanonicalModelFields = {};
	if (Array.isArray(raw.input)) {
		const present = new Set<ModelModality>(
			raw.input.filter((m): m is ModelModality => m === "text" || m === "image"),
		);
		const ordered = MODALITY_ORDER.filter((m) => present.has(m));
		if (ordered.length > 0) out.input = ordered;
	}
	if (typeof raw.reasoning === "boolean") out.reasoning = raw.reasoning;
	if (isPositiveInt(raw.contextWindow)) out.contextWindow = raw.contextWindow;
	if (isPositiveInt(raw.maxTokens)) out.maxTokens = raw.maxTokens;
	const tlm = canonicalizeThinkingLevelMap(raw.thinkingLevelMap);
	if (tlm !== undefined) out.thinkingLevelMap = tlm;
	if (isPlainObject(raw.compat) && Object.keys(raw.compat).length > 0) out.compat = raw.compat as Compat;
	return Object.keys(out).length > 0 ? out : undefined;
}
