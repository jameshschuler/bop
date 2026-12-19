import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { mixtapeQuery } from "#/lib/queries";

export function useRemovePick(mixtapeId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (pickId: string) =>
			api<void>(
				`/mixtapes/${encodeURIComponent(mixtapeId)}/picks/${encodeURIComponent(pickId)}`,
				{ method: "DELETE" },
			),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: mixtapeQuery(mixtapeId).queryKey,
			}),
	});
}
