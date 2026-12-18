import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "#/components/account/LoginPage";
import { safeRedirect } from "#/lib/login";

interface LoginSearch {
	redirect?: string;
}

export const Route = createFileRoute("/login")({
	validateSearch: (search: Record<string, unknown>): LoginSearch => ({
		redirect: safeRedirect(search.redirect),
	}),
	component: LoginPage,
});
