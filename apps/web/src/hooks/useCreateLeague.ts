import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { leaguesQuery } from "#/lib/queries";
import type { LeagueRef, NewLeague } from "#/types/api";

export function useCreateLeague() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (league: NewLeague) =>
			api<LeagueRef>("/leagues", {
				method: "POST",
				body: JSON.stringify(league),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: leaguesQuery.queryKey });
		},
	});
}
