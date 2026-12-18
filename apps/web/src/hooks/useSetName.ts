import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "#/lib/api";
import { meQuery } from "#/lib/queries";
import type { Me } from "#/types/api";

export function useSetName() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (displayName: string) =>
			api<Me>("/me/name", {
				method: "PUT",
				body: JSON.stringify({ displayName }),
			}),
		onSuccess: (me) => queryClient.setQueryData(meQuery.queryKey, me),
	});
}
