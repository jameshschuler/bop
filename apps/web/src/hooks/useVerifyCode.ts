import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type CodeKind, verifyCode } from "#/lib/login";

interface VerifyInput {
	email: string;
	code: string;
}

export function useVerifyCode(kind: CodeKind) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ email, code }: VerifyInput) => verifyCode(kind, email, code),
		onSuccess: () => {
			if (kind === "login") {
				queryClient.clear();
			}
		},
	});
}
