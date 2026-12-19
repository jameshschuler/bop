import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { leagueQuery, mixtapeQuery } from "#/lib/queries";

export function useEndStage(mixtapeId: string, leagueId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () =>
			api<void>(`/mixtapes/${encodeURIComponent(mixtapeId)}/end-stage`, {
				method: "POST",
			}),
		onSettled: () => {
			queryClient.invalidateQueries({
				queryKey: leagueQuery(leagueId).queryKey,
			});
			return queryClient.invalidateQueries({
				queryKey: mixtapeQuery(mixtapeId).queryKey,
			});
		},
	});
}
