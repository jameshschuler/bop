import {
	keepPreviousData,
	type QueryClient,
	queryOptions,
} from "@tanstack/react-query";
import type {
	Club,
	ClubSummary,
	Invite,
	Me,
	Mix,
	PlayerStats,
	Song,
} from "#/types/api";
import { api, publicApi } from "./api";
import { refetchDelay } from "./mixes";

export const meQuery = queryOptions({
	queryKey: ["me"],
	queryFn: () => api<Me>("/me"),
});

export const statsQuery = queryOptions({
	queryKey: ["me", "stats"],
	queryFn: () => api<PlayerStats>("/me/stats"),
});

export const clubsQuery = queryOptions({
	queryKey: ["clubs"],
	queryFn: () => api<ClubSummary[]>("/clubs"),
});

export function clubQuery(id: string) {
	return queryOptions({
		queryKey: ["clubs", id],
		queryFn: () => api<Club>(`/clubs/${encodeURIComponent(id)}`),
		refetchInterval: (query) =>
			refetchDelay(query.state.data?.mixes ?? [], new Date()),
	});
}

export function inviteQuery(code: string) {
	return queryOptions({
		queryKey: ["invites", code],
		queryFn: () => publicApi<Invite>(`/invites/${encodeURIComponent(code)}`),
	});
}

export function mixQuery(id: string) {
	return queryOptions({
		queryKey: ["mixes", id],
		queryFn: () => api<Mix>(`/mixes/${encodeURIComponent(id)}`),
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

export function showNewAvatar(
	queryClient: QueryClient,
	avatarUrl: string | null,
): Promise<void> {
	queryClient.setQueryData(meQuery.queryKey, (me) =>
		me ? { ...me, avatarUrl } : me,
	);
	return Promise.all([
		queryClient.invalidateQueries({ queryKey: clubsQuery.queryKey }),
		queryClient.invalidateQueries({ queryKey: ["mixes"] }),
	]).then(() => undefined);
}
