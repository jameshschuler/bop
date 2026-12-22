import { Input } from "#/components/ui/input";
import { CopyButton } from "./CopyButton";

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
				className="h-9 min-w-0 flex-1"
				onClick={(event) => event.currentTarget.select()}
			/>
			<CopyButton text={url} />
		</div>
	);
}
