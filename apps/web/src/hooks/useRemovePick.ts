import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { mixQuery } from "#/lib/queries";

export function useRemovePick(mixId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (pickId: string) =>
			api<void>(
				`/mixes/${encodeURIComponent(mixId)}/picks/${encodeURIComponent(pickId)}`,
				{ method: "DELETE" },
			),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: mixQuery(mixId).queryKey,
			}),
	});
}
