import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type {
	Invite,
	League,
	LeagueSummary,
	Me,
	Mixtape,
	Song,
} from "#/types/api";
import { api, publicApi } from "./api";
import { refetchDelay } from "./mixtapes";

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
		refetchInterval: (query) =>
			refetchDelay(query.state.data?.mixtapes ?? [], new Date()),
	});
}

export function inviteQuery(code: string) {
	return queryOptions({
		queryKey: ["invites", code],
		queryFn: () => publicApi<Invite>(`/invites/${encodeURIComponent(code)}`),
	});
}

export function mixtapeQuery(id: string) {
	return queryOptions({
		queryKey: ["mixtapes", id],
		queryFn: () => api<Mixtape>(`/mixtapes/${encodeURIComponent(id)}`),
		refetchInterval: (query) =>
			refetchDelay(query.state.data ? [query.state.data] : [], new Date()),
	});
}

export function songSearchQuery(query: string) {
	return queryOptions({
		queryKey: ["songs", query],
		queryFn: () => api<Song[]>(`/songs?q=${encodeURIComponent(query)}`),
		enabled: query !== "",
		staleTime: 5 * 60 * 1000,
		placeholderData: keepPreviousData,
	});
}
