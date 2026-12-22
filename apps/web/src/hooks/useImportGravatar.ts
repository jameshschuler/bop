import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { showNewAvatar } from "#/lib/queries";

export function useImportGravatar() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () =>
			api<{ avatarUrl: string }>("/me/avatar/gravatar", { method: "POST" }),
		onSuccess: ({ avatarUrl }) => showNewAvatar(queryClient, avatarUrl),
	});
}
