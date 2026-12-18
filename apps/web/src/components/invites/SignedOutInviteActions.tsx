import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Button, buttonVariants } from "#/components/ui/button";
import { useJoinAsGuest } from "#/hooks/useJoinAsGuest";
import { loginErrorMessage } from "#/lib/login";

interface SignedOutInviteActionsProps {
	code: string;
	allowGuests: boolean;
}

export function SignedOutInviteActions({
	code,
	allowGuests,
}: SignedOutInviteActionsProps) {
	const joinAsGuest = useJoinAsGuest();
	const login = (
		<Link
			to="/login"
			search={{ redirect: `/join/${code}` }}
			className={cn(
				buttonVariants({
					variant: allowGuests ? "outline" : "default",
					size: "lg",
				}),
				"w-full sm:w-auto",
			)}
		>
			{allowGuests ? "Log in with email" : "Log in to join"}
		</Link>
	);

	if (!allowGuests) {
		return login;
	}
	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-2 sm:flex-row">
				<Button
					size="lg"
					disabled={joinAsGuest.isPending}
					onClick={() => joinAsGuest.mutate()}
					className="w-full sm:w-auto"
				>
					{joinAsGuest.isPending ? "Joining…" : "Join as a guest"}
				</Button>
				{login}
			</div>
			<p className="text-sm text-muted-foreground">
				Guests don't get emails. You can add your email later.
			</p>
			{joinAsGuest.error && (
				<p role="alert" className="text-sm text-destructive">
					{loginErrorMessage(joinAsGuest.error, "guest")}
				</p>
			)}
		</div>
	);
}
