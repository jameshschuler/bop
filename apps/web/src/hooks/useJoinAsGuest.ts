import { useMutation } from "@tanstack/react-query";
import { joinAsGuest } from "#/lib/login";

export function useJoinAsGuest() {
	return useMutation({ mutationFn: joinAsGuest });
}
