import { Link } from "@tanstack/react-router";
import { AccountMenu } from "#/components/account/AccountMenu";

export function AppHeader() {
	return (
		<header className="sticky top-0 z-10 border-b border-border bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
			<div className="mx-auto flex h-12 max-w-5xl items-center justify-between pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
				<Link
					to="/"
					className="flex items-baseline gap-0.5 rounded-md font-display text-2xl font-extrabold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					Bop
					<span aria-hidden className="size-2 rounded-full bg-primary" />
				</Link>
				<AccountMenu />
			</div>
		</header>
	);
}
