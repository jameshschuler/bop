import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { clubQuery, clubsQuery } from "#/lib/queries";

export function useDeleteMix(mixId: string, clubId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () =>
			api<void>(`/mixes/${encodeURIComponent(mixId)}`, { method: "DELETE" }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: clubsQuery.queryKey });
			queryClient.invalidateQueries({ queryKey: clubQuery(clubId).queryKey });
		},
	});
}
