import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect } from "react";
import { Notice } from "#/components/shared/Notice";
import { useAuthUser } from "#/hooks/useAuthUser";
import { EmailCodeFlow } from "./EmailCodeFlow";

export function LoginPage() {
	const user = useAuthUser();
	const navigate = useNavigate();
	const { redirect = "/" } = useSearch({ from: "/login" });
	const loggedIn = Boolean(user && !user.is_anonymous);

	useEffect(() => {
		if (loggedIn) {
			navigate({ href: redirect, replace: true });
		}
	}, [loggedIn, navigate, redirect]);

	if (loggedIn) {
		return null;
	}
	return (
		<section className="flex w-full flex-col gap-6 sm:mx-auto sm:mt-8 sm:max-w-sm sm:rounded-lg sm:border sm:border-border sm:bg-card sm:p-6">
			<div className="flex flex-col gap-1">
				<h1 className="text-xl font-semibold">Log in to Bop</h1>
				<p className="text-muted-foreground">
					We'll email you a code. No password needed.
				</p>
			</div>
			{user?.is_anonymous && (
				<Notice
					title="You're playing as a guest"
					description="Logging in to an account leaves your guest leagues behind. To keep them, add your email from a league page instead."
				/>
			)}
			<EmailCodeFlow kind="login" />
		</section>
	);
}
