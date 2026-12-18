import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "#/lib/supabase";

export function useLogOut() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	return useMutation({
		mutationFn: async () => {
			const { error } = await supabase.auth.signOut({ scope: "local" });
			if (error) {
				throw error;
			}
		},
		onSuccess: async () => {
			queryClient.clear();
			await navigate({ to: "/" });
		},
	});
}
