import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { mixtapeQuery } from "#/lib/queries";

interface ToggleVote {
	pickId: string;
	vote: boolean;
}

export function useToggleVote(mixtapeId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ pickId, vote }: ToggleVote) =>
			api<void>(
				`/mixtapes/${encodeURIComponent(mixtapeId)}/votes/${encodeURIComponent(pickId)}`,
				{ method: vote ? "PUT" : "DELETE" },
			),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: mixtapeQuery(mixtapeId).queryKey,
			}),
	});
}
