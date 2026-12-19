import { Label } from "#/components/ui/label";
import { Switch } from "#/components/ui/switch";

interface AllowGuestsFieldProps {
	checked: boolean;
	onChange: (checked: boolean) => void;
}

export function AllowGuestsField({ checked, onChange }: AllowGuestsFieldProps) {
	return (
		<div className="flex items-start justify-between gap-3">
			<div className="flex min-w-0 flex-col gap-1">
				<Label htmlFor="allow-guests">Let people join without an email</Label>
				<p className="text-sm text-muted-foreground">
					Guests skip the login, but they won't get emails when picking or
					voting opens.
				</p>
			</div>
			<Switch
				id="allow-guests"
				checked={checked}
				onCheckedChange={onChange}
				className="mt-0.5"
			/>
		</div>
	);
}
