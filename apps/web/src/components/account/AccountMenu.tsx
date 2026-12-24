import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CircleUserIcon, LogOutIcon, UserIcon } from "lucide-react";
import { useState } from "react";
import { PlayerAvatar } from "#/components/shared/PlayerAvatar";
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
import { meQuery } from "#/lib/queries";
import { GuestLogOutDialog } from "./GuestLogOutDialog";
import { ThemeMenuGroup } from "./ThemeMenuGroup";

export function AccountMenu() {
	const user = useAuthUser();
	const logOut = useLogOut();
	const { data: me } = useQuery({ ...meQuery, enabled: Boolean(user) });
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
					render={
						<Button
							variant="ghost"
							size="icon-lg"
							className="size-10 rounded-full"
							aria-label="Account"
						/>
					}
				>
					{me?.displayName ? (
						<PlayerAvatar name={me.displayName} avatarUrl={me.avatarUrl} />
					) : (
						<CircleUserIcon />
					)}
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-60">
					<DropdownMenuGroup>
						<DropdownMenuLabel className="truncate">
							{user.is_anonymous ? "Guest" : user.email}
						</DropdownMenuLabel>
					</DropdownMenuGroup>
					<DropdownMenuSeparator />
					<DropdownMenuItem render={<Link to="/profile" />}>
						<UserIcon className="text-muted-foreground" />
						Profile
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<ThemeMenuGroup />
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
