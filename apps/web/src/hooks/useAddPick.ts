import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { mixtapeQuery } from "#/lib/queries";
import type { Pick } from "#/types/api";

export function useAddPick(mixtapeId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (appleMusicId: string) =>
			api<Pick>(`/mixtapes/${encodeURIComponent(mixtapeId)}/picks`, {
				method: "POST",
				body: JSON.stringify({ appleMusicId }),
			}),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: mixtapeQuery(mixtapeId).queryKey,
			}),
	});
}
