import { UploadIcon } from "lucide-react";
import { useRef } from "react";
import { Button } from "#/components/ui/button";
import { useAuthUser } from "#/hooks/useAuthUser";
import { useImportGravatar } from "#/hooks/useImportGravatar";
import { useRemoveAvatar } from "#/hooks/useRemoveAvatar";
import { useSetAvatar } from "#/hooks/useSetAvatar";

export function AvatarActions({ hasAvatar }: { hasAvatar: boolean }) {
	const user = useAuthUser();
	const input = useRef<HTMLInputElement>(null);
	const setAvatar = useSetAvatar();
	const importGravatar = useImportGravatar();
	const removeAvatar = useRemoveAvatar();
	const pending =
		setAvatar.isPending || importGravatar.isPending || removeAvatar.isPending;
	const error = setAvatar.error ?? importGravatar.error ?? removeAvatar.error;

	function reset() {
		setAvatar.reset();
		importGravatar.reset();
		removeAvatar.reset();
	}

	function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
		const photo = event.target.files?.[0];
		event.target.value = "";
		if (photo) {
			reset();
			setAvatar.mutate(photo);
		}
	}

	return (
		<div className="flex flex-col gap-2">
			<input
				ref={input}
				type="file"
				accept="image/*"
				className="hidden"
				onChange={handleFile}
			/>
			<div className="flex flex-wrap gap-2">
				<Button
					size="lg"
					disabled={pending}
					onClick={() => input.current?.click()}
				>
					<UploadIcon data-icon="inline-start" />
					{setAvatar.isPending ? "Uploading…" : "Upload photo"}
				</Button>
				{user?.email && (
					<Button
						variant="outline"
						size="lg"
						disabled={pending}
						onClick={() => {
							reset();
							importGravatar.mutate();
						}}
					>
						{importGravatar.isPending ? "Getting Gravatar…" : "Use Gravatar"}
					</Button>
				)}
				{hasAvatar && (
					<Button
						variant="ghost"
						size="lg"
						disabled={pending}
						onClick={() => {
							reset();
							removeAvatar.mutate();
						}}
					>
						{removeAvatar.isPending ? "Removing…" : "Remove"}
					</Button>
				)}
			</div>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't update your photo: {error.message}.
				</p>
			)}
		</div>
	);
}
