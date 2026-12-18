import { Input } from "#/components/ui/input";
import { CopyLinkButton } from "./CopyLinkButton";

interface LinkFieldProps {
	label: string;
	url: string;
}

export function LinkField({ label, url }: LinkFieldProps) {
	return (
		<div className="flex w-full min-w-0 items-center gap-2">
			<Input
				readOnly
				value={url}
				aria-label={label}
				className="min-w-0 flex-1"
				onClick={(event) => event.currentTarget.select()}
			/>
			<CopyLinkButton url={url} />
		</div>
	);
}
