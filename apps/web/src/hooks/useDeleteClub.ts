import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { clubsQuery } from "#/lib/queries";

export function useDeleteClub(clubId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () =>
			api<void>(`/clubs/${encodeURIComponent(clubId)}`, { method: "DELETE" }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: clubsQuery.queryKey });
		},
	});
}
