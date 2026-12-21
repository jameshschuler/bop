import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { clubQuery, clubsQuery, mixQuery } from "#/lib/queries";
import type { NewMix } from "#/types/api";

export function useUpdateMix(mixId: string, clubId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (mix: NewMix) =>
			api<void>(`/mixes/${encodeURIComponent(mixId)}`, {
				method: "PATCH",
				body: JSON.stringify(mix),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: clubsQuery.queryKey });
			queryClient.invalidateQueries({ queryKey: clubQuery(clubId).queryKey });
			return queryClient.invalidateQueries({
				queryKey: mixQuery(mixId).queryKey,
			});
		},
	});
}
