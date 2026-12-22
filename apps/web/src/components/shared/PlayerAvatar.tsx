import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { apiAssetUrl } from "#/lib/api";
import { initials } from "#/lib/avatars";

interface PlayerAvatarProps {
	name: string;
	avatarUrl: string | null;
	size?: "sm" | "default" | "lg";
	className?: string;
}

export function PlayerAvatar({
	name,
	avatarUrl,
	size,
	className,
}: PlayerAvatarProps) {
	return (
		<Avatar size={size} className={className}>
			{avatarUrl && <AvatarImage src={apiAssetUrl(avatarUrl)} alt="" />}
			<AvatarFallback aria-hidden>{initials(name)}</AvatarFallback>
		</Avatar>
	);
}
