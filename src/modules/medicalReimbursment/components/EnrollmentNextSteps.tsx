import { CalendarDays } from "lucide-react";

import Card from "../../../components/common/Card";
import NextStepsPanel, {
	type NextStep,
} from "../../../components/ui/NextStepsPanel";

import { financialYearLabel } from "../hooks/useMedicalEnrollment";

const STEPS: readonly NextStep[] = [
	{
		title: "Retirees are saved to the list",
		description:
			"Nobody is emailed yet. Check the email and mobile now: they are fixed once a claim is started.",
	},
	{
		title: "You start their claim",
		description:
			"Use Initiate claim on the list, or Initiate all. Each retiree gets a secure link by email.",
	},
	{
		title: "Retiree submits, you review",
		description:
			"They sign in with their mobile for later claims. Track everything in Medical Reimbursement Claims.",
	},
];

type Props = {
	financialYear: number | null;
	className?: string;
};

/** Side column of the Add retirees page: the year being added to, then the steps. */
export default function EnrollmentNextSteps({ financialYear, className }: Props) {
	return (
		<div className={`flex flex-col gap-4 ${className ?? ""}`}>
			<Card
				title={
					<h3 className="text-base font-semibold text-fg">Financial year</h3>
				}
			>
				<div className="flex items-start gap-3 px-4.5 pb-4">
					<CalendarDays
						size={20}
						className="mt-0.5 shrink-0 text-accent-text"
						aria-hidden
					/>
					<div>
						{financialYear !== null ? (
							<>
								<p className="text-sm font-medium text-fg">
									FY {financialYearLabel(financialYear)}
								</p>
								<p className="mt-0.5 text-sm text-fg-secondary">
									April {financialYear} to March {financialYear + 1}. Retirees
									are always added to the current year.
								</p>
							</>
						) : (
							<p className="text-sm text-fg-secondary">
								Checking the current financial year...
							</p>
						)}
					</div>
				</div>
			</Card>
			<NextStepsPanel steps={STEPS} />
		</div>
	);
}
