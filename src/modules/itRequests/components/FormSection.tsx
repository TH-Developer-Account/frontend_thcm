import type { ReactNode } from "react";

type FormSectionProps = {
	title: string;
	subtitle?: string;
	children: ReactNode;
};

/** Titled block inside the form card. */
const FormSection = ({ title, subtitle, children }: FormSectionProps) => (
	<section className="it-request-form-section">
		<header className="it-request-form-section-header">
			<h3 className="it-request-form-section-title">{title}</h3>
			{subtitle ? (
				<p className="it-request-form-section-subtitle">{subtitle}</p>
			) : null}
		</header>
		{children}
	</section>
);

export default FormSection;
