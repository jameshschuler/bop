import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { mixQuery } from "#/lib/queries";

interface ToggleVote {
	pickId: string;
	vote: boolean;
}

export function useToggleVote(mixId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ pickId, vote }: ToggleVote) =>
			api<void>(
				`/mixes/${encodeURIComponent(mixId)}/votes/${encodeURIComponent(pickId)}`,
				{ method: vote ? "PUT" : "DELETE" },
			),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: mixQuery(mixId).queryKey,
			}),
	});
}
