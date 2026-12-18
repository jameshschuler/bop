import { Link } from "@tanstack/react-router";
import { Notice } from "#/components/shared/Notice";
import { buttonVariants } from "#/components/ui/button";

interface NotFoundProps {
	title: string;
	description: string;
}

export function NotFound({ title, description }: NotFoundProps) {
	return (
		<Notice title={title} description={description}>
			<Link
				to="/"
				className={buttonVariants({ variant: "outline", size: "sm" })}
			>
				Back home
			</Link>
		</Notice>
	);
}
