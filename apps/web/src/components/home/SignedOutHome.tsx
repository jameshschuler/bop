import { LandingCta } from "./LandingCta";
import { LandingFeatures } from "./LandingFeatures";
import { LandingHero } from "./LandingHero";
import { LandingSteps } from "./LandingSteps";

export function SignedOutHome() {
	return (
		<div className="flex flex-col gap-12 pb-6 sm:gap-20">
			<LandingHero />
			<LandingSteps />
			<LandingFeatures />
			<LandingCta />
		</div>
	);
}
