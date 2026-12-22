import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { showNewAvatar } from "#/lib/queries";

export function useRemoveAvatar() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () =>
			api<{ avatarUrl: null }>("/me/avatar", { method: "DELETE" }),
		onSuccess: ({ avatarUrl }) => showNewAvatar(queryClient, avatarUrl),
	});
}
