import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { clubsQuery } from "#/lib/queries";
import type { ClubRef, NewClub } from "#/types/api";

export function useCreateClub() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (club: NewClub) =>
			api<ClubRef>("/clubs", {
				method: "POST",
				body: JSON.stringify(club),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: clubsQuery.queryKey });
		},
	});
}
