import { useId } from "react";

interface SettingsGroupProps {
	title: string;
	description?: string;
	error?: string;
	children: React.ReactNode;
}

export function SettingsGroup({
	title,
	description,
	error,
	children,
}: SettingsGroupProps) {
	const descriptionId = useId();

	return (
		<fieldset
			aria-describedby={description ? descriptionId : undefined}
			className="min-w-0"
		>
			<legend className="text-sm font-medium">{title}</legend>
			{description && (
				<p id={descriptionId} className="mt-0.5 text-sm text-muted-foreground">
					{description}
				</p>
			)}
			<div className="mt-2 flex flex-col divide-y divide-border rounded-lg border border-border">
				{children}
			</div>
			{error && (
				<p role="alert" className="mt-2 text-sm text-destructive">
					{error}
				</p>
			)}
		</fieldset>
	);
}
