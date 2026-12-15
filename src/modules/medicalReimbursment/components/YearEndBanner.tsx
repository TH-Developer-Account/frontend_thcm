import { Alert } from "../../../components/common/Alert";
import { staffYearEndMessage } from "../helpers/yearEnd.helper";
import type { YearEndInfo } from "../types/yearEnd.types";

type Props = {
	yearEnd: YearEndInfo | null | undefined;
	className?: string;
};

/** Year-end reminder notice for HR and administrators. */
export default function YearEndBanner({ yearEnd, className }: Props) {
	const message = yearEnd ? staffYearEndMessage(yearEnd) : null;
	if (!message) return null;
	return (
		<div className={className}>
			<Alert
				type="banner"
				variant={message.variant}
				title={message.title}
				description={message.description}
			/>
		</div>
	);
}
