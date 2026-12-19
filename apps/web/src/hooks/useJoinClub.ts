import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { clubsQuery } from "#/lib/queries";
import type { ClubRef } from "#/types/api";

export function useJoinClub(code: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () =>
			api<ClubRef>(`/invites/${encodeURIComponent(code)}/join`, {
				method: "POST",
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: clubsQuery.queryKey });
		},
	});
}
