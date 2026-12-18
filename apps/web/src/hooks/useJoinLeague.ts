import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { leaguesQuery } from "#/lib/queries";
import type { LeagueRef } from "#/types/api";

export function useJoinLeague(code: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () =>
			api<LeagueRef>(`/invites/${encodeURIComponent(code)}/join`, {
				method: "POST",
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: leaguesQuery.queryKey });
		},
	});
}
