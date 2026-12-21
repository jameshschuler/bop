import { SettingsGroup } from "#/components/shared/SettingsGroup";
import { Label } from "#/components/ui/label";
import { Switch } from "#/components/ui/switch";

interface AllowGuestsFieldProps {
	checked: boolean;
	onChange: (checked: boolean) => void;
}

export function AllowGuestsField({ checked, onChange }: AllowGuestsFieldProps) {
	return (
		<SettingsGroup title="Joining">
			<div className="flex items-center justify-between gap-3 p-3">
				<div className="flex min-w-0 flex-col gap-0.5">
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
				/>
			</div>
		</SettingsGroup>
	);
}
