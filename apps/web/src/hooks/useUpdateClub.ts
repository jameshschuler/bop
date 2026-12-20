import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { clubQuery, clubsQuery } from "#/lib/queries";
import type { NewClub } from "#/types/api";

export function useUpdateClub(clubId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (club: NewClub) =>
			api<void>(`/clubs/${encodeURIComponent(clubId)}`, {
				method: "PATCH",
				body: JSON.stringify(club),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: clubsQuery.queryKey });
			return queryClient.invalidateQueries({
				queryKey: clubQuery(clubId).queryKey,
			});
		},
	});
}
