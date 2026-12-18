interface NoticeProps {
	title: string;
	description?: string;
	children?: React.ReactNode;
}

export function Notice({ title, description, children }: NoticeProps) {
	return (
		<div className="flex flex-col items-start gap-3 rounded-lg bg-muted/50 p-4">
			<div className="flex flex-col gap-1">
				<p className="font-medium">{title}</p>
				{description && (
					<p className="text-sm text-muted-foreground">{description}</p>
				)}
			</div>
			{children}
		</div>
	);
}
