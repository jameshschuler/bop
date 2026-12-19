import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { leagueQuery } from "#/lib/queries";
import type { MixtapeRef, NewMixtape } from "#/types/api";

export function useStartMixtape(leagueId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (mixtape: NewMixtape) =>
			api<MixtapeRef>(`/leagues/${encodeURIComponent(leagueId)}/mixtapes`, {
				method: "POST",
				body: JSON.stringify(mixtape),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: leagueQuery(leagueId).queryKey,
			});
		},
	});
}
