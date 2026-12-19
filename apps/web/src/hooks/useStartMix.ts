import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { clubQuery } from "#/lib/queries";
import type { MixRef, NewMix } from "#/types/api";

export function useStartMix(clubId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (mix: NewMix) =>
			api<MixRef>(`/clubs/${encodeURIComponent(clubId)}/mixes`, {
				method: "POST",
				body: JSON.stringify(mix),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: clubQuery(clubId).queryKey,
			});
		},
	});
}
