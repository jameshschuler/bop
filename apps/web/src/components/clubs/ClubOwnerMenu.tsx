import { useNavigate } from "@tanstack/react-router";
import { EllipsisIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { DeleteDialog } from "#/components/shared/DeleteDialog";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useDeleteClub } from "#/hooks/useDeleteClub";
import type { Club } from "#/types/api";

export function ClubOwnerMenu({ club }: { club: Club }) {
	const [deleting, setDeleting] = useState(false);
	const deleteClub = useDeleteClub(club.id);
	const navigate = useNavigate();

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							variant="outline"
							size="icon-lg"
							aria-label="Club actions"
						/>
					}
				>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-44">
					<DropdownMenuItem
						onClick={() =>
							navigate({
								to: "/clubs/$clubId/edit",
								params: { clubId: club.id },
							})
						}
					>
						<PencilIcon className="text-muted-foreground" />
						Edit club
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						variant="destructive"
						onClick={() => {
							deleteClub.reset();
							setDeleting(true);
						}}
					>
						<Trash2Icon />
						Delete club
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<DeleteDialog
				open={deleting}
				onOpenChange={setDeleting}
				title="Delete this club?"
				description="Its mixes, picks, votes and standings go too, for everyone. This can't be undone."
				name={club.name}
				mutation={deleteClub}
				onConfirm={() =>
					deleteClub.mutate(undefined, {
						onSuccess: () => navigate({ to: "/" }),
					})
				}
			/>
		</>
	);
}
