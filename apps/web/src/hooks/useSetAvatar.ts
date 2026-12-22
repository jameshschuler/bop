import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { resizeAvatar } from "#/lib/avatars";
import { showNewAvatar } from "#/lib/queries";

export function useSetAvatar() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (photo: File) =>
			api<{ avatarUrl: string }>("/me/avatar", {
				method: "PUT",
				headers: { "Content-Type": "image/jpeg" },
				body: await resizeAvatar(photo),
			}),
		onSuccess: ({ avatarUrl }) => showNewAvatar(queryClient, avatarUrl),
	});
}
