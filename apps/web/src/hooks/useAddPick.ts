import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { mixQuery } from "#/lib/queries";
import type { Pick } from "#/types/api";

export function useAddPick(mixId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (appleMusicId: string) =>
			api<Pick>(`/mixes/${encodeURIComponent(mixId)}/picks`, {
				method: "POST",
				body: JSON.stringify({ appleMusicId }),
			}),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: mixQuery(mixId).queryKey,
			}),
	});
}
