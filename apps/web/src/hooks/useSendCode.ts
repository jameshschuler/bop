import { useMutation } from "@tanstack/react-query";
import { type CodeKind, sendCode } from "#/lib/login";

export function useSendCode(kind: CodeKind) {
	return useMutation({ mutationFn: (email: string) => sendCode(kind, email) });
}
