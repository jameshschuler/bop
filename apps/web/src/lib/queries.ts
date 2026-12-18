import { queryOptions } from "@tanstack/react-query";
import type { Invite, League, LeagueSummary, Me } from "#/types/api";
import { api, publicApi } from "./api";

export const meQuery = queryOptions({
	queryKey: ["me"],
	queryFn: () => api<Me>("/me"),
});

export const leaguesQuery = queryOptions({
	queryKey: ["leagues"],
	queryFn: () => api<LeagueSummary[]>("/leagues"),
});

export function leagueQuery(id: string) {
	return queryOptions({
		queryKey: ["leagues", id],
		queryFn: () => api<League>(`/leagues/${encodeURIComponent(id)}`),
	});
}

export function inviteQuery(code: string) {
	return queryOptions({
		queryKey: ["invites", code],
		queryFn: () => publicApi<Invite>(`/invites/${encodeURIComponent(code)}`),
	});
}
