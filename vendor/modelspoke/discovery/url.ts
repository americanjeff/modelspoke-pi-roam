const DEFAULT_BASE_PATH = "/v1";

export function normalizeBasePath(pathname: string): string {
	if (!pathname || pathname === "/") return DEFAULT_BASE_PATH;
	const trimmed = pathname.replace(/\/$/, "");
	return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

export function normalizeRouteBaseUrl(baseURL: string): string {
	let url: URL;
	try {
		url = new URL(baseURL);
	} catch {
		throw new Error(`Invalid route baseURL: ${baseURL}`);
	}
	if (!url.hostname) throw new Error(`Invalid route baseURL (no host): ${baseURL}`);
	if (url.protocol !== "http:" && url.protocol !== "https:") {
		throw new Error(`Unsupported route protocol: ${url.protocol}`);
	}
	if (url.username || url.password) throw new Error("Route baseURL must not contain credentials");
	url.pathname = normalizeBasePath(url.pathname);
	url.search = "";
	url.hash = "";
	return url.toString().replace(/\/$/, "");
}
