import { ApiError, readResponse } from "./http-errors";
import { supabase } from "./supabase";

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
	const { data } = await supabase.auth.getSession();
	if (!data.session) {
		throw new ApiError(401, "Log in to continue.");
	}
	const headers = new Headers(init.headers);
	if (!headers.has("Content-Type")) {
		headers.set("Content-Type", "application/json");
	}
	headers.set("Authorization", `Bearer ${data.session.access_token}`);
	return readResponse<T>(await fetch(apiUrl(path), { ...init, headers }));
}

export async function publicApi<T>(path: string): Promise<T> {
	return readResponse<T>(await fetch(apiUrl(path)));
}

export function apiAssetUrl(path: string): string {
	return `${import.meta.env.VITE_API_URL}${path}`;
}

function apiUrl(path: string): string {
	return apiAssetUrl(`/api/v1${path}`);
}
