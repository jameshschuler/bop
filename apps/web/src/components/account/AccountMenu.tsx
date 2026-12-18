import { Link } from "@tanstack/react-router";
import { CircleUserIcon, LogOutIcon } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useAuthUser } from "#/hooks/useAuthUser";
import { useLogOut } from "#/hooks/useLogOut";
import { GuestLogOutDialog } from "./GuestLogOutDialog";

export function AccountMenu() {
	const user = useAuthUser();
	const logOut = useLogOut();
	const [confirmingLogOut, setConfirmingLogOut] = useState(false);

	if (user === undefined) {
		return null;
	}
	if (!user) {
		return (
			<Link
				to="/login"
				className={buttonVariants({ variant: "ghost", size: "sm" })}
			>
				Log in
			</Link>
		);
	}

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={<Button variant="ghost" size="icon" aria-label="Account" />}
				>
					<CircleUserIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-60">
					<DropdownMenuGroup>
						<DropdownMenuLabel className="truncate">
							{user.is_anonymous ? "Guest" : user.email}
						</DropdownMenuLabel>
					</DropdownMenuGroup>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						disabled={logOut.isPending}
						closeOnClick={user.is_anonymous}
						onClick={() =>
							user.is_anonymous ? setConfirmingLogOut(true) : logOut.mutate()
						}
					>
						<LogOutIcon className="text-muted-foreground" />
						{logOut.isPending ? "Logging out…" : "Log out"}
					</DropdownMenuItem>
					{logOut.error && !user.is_anonymous && (
						<p role="alert" className="px-2 py-1.5 text-sm text-destructive">
							Couldn't log out. Try again.
						</p>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
			<GuestLogOutDialog
				open={confirmingLogOut}
				onOpenChange={setConfirmingLogOut}
				logOut={logOut}
			/>
		</>
	);
}
