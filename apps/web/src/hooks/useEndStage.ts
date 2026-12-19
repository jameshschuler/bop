import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { clubQuery, mixQuery } from "#/lib/queries";

export function useEndStage(mixId: string, clubId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () =>
			api<void>(`/mixes/${encodeURIComponent(mixId)}/end-stage`, {
				method: "POST",
			}),
		onSettled: () => {
			queryClient.invalidateQueries({
				queryKey: clubQuery(clubId).queryKey,
			});
			return queryClient.invalidateQueries({
				queryKey: mixQuery(mixId).queryKey,
			});
		},
	});
}
