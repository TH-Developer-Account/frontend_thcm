import type { LucideIcon } from "lucide-react";
import type {
	ButtonHTMLAttributes,
	ComponentType,
	MouseEvent,
	ReactNode,
	CSSProperties,
} from "react";

export interface ToggleProps {
	checked: boolean;
	onChange: (checked: boolean) => void;
	disabled?: boolean;
	label?: string;
	size?: "sm" | "md" | "lg";
	className?: string;
}

export interface TabItem<T extends string> {
	label: string;
	value: T;
	badge?: React.ReactNode;
	/** Shown but not selectable; skipped by arrow-key navigation. */
	disabled?: boolean;
}

type TabsBarBaseProps<T extends string> = {
	items: readonly TabItem<T>[];
	/** "underline" (default) — original look. "soft" — pill-style active
	 * state, similar to the FilterTabs soft variant. */
	variant?: "underline" | "soft";
	/** CSS color value (e.g. "var(--color-brand)") for the active label
	 * and indicator, and — in soft variant — the pill's text/base color. */
	color?: string;
	/** Soft variant only: background color of the active pill. */
	softBackground?: string;
	className?: string;
	ariaLabel?: string;
};

export type TabsBarProps<T extends string> =
	| (TabsBarBaseProps<T> & {
			mode?: "single";
			active: T;
			onChange: (value: T) => void;
	  })
	| (TabsBarBaseProps<T> & {
			mode: "multi";
			active: T[];
			onChange: (value: T[]) => void;
	  });

export interface PaginationProps {
	pageIndex: number;
	pageSize: number;
	totalPages: number;
	onPageChange: (pageIndex: number) => void;
	onPageSizeChange: (pageSize: number) => void;
	variant?: "default" | "compact";
	scrollTargetId?: string; // optional container id to scroll
	pageSizeOptions?: number[];
}

export type ModalSize = "sm" | "md" | "lg" | "xl" | "full";

export type ModalMode = "standard" | "shell";

export type ModalProps = {
	open: boolean;
	children: ReactNode;
	onClose?: () => void;

	title?: string;
	size?: ModalSize;
	mode?: ModalMode;
	className?: string;

	header_children?: ReactNode;
	footer_children?: ReactNode;
	footer_actions?: ReactNode;

	dialogRole?: "dialog" | "alertdialog";
	ariaLabel?: string;
	ariaDescribedBy?: string;
	closeOnOverlayClick?: boolean;
	/** One line under the title (what this dialog is for). Wired to aria-describedby. */
	description?: ReactNode;
};

export type CardProps = {
	children: React.ReactNode;
	className?: string;
	onClick?: () => void;
	hoverable?: boolean;
	style?: React.CSSProperties;
};

export type ButtonAppearance =
	| "cta"
	| "standard"
	| "filter"
	| "toggle"
	| "segmented"
	| "icon"
	| "ghost"
	| "switch"
	| "transparent";

export type ButtonVariant =
	| "brand"
	| "iron"
	| "outline"
	| "secondary"
	| "danger"
	| "success"
	| "warning"
	| "transparent"
	| "brand"
	| "brand-soft"
	| "brand-softest"
	| "iron"
	| "outline"
	| "secondary"
	| "danger"
	| "danger-soft"
	| "danger-softest"
	| "success"
	| "success-soft"
	| "success-softest"
	| "warning"
	| "warning-soft"
	| "warning-softest"
	| "info"
	| "info-soft"
	| "info-softest"
	| "transparent";

export type ButtonSize = "sm" | "md" | "lg" | "xl";

export type ButtonIconProps = {
	size?: string | number;
	color?: string;
	className?: string;
	style?: CSSProperties;
	"aria-hidden"?: boolean | "true" | "false";
};

export interface ButtonProps extends Omit<
	ButtonHTMLAttributes<HTMLButtonElement>,
	"children"
> {
	text?: ReactNode;
	children?: ReactNode;

	appearance?: ButtonAppearance;
	variant?: ButtonVariant;
	size?: ButtonSize;

	active?: boolean;
	loading?: boolean;
	fullWidth?: boolean;

	Icon?: ComponentType<ButtonIconProps>;
	iconPosition?: "left" | "right";
	iconSize?: number;
	iconColor?: CSSProperties["color"];

	path?: string;
	isTooltip?: ReactNode;
	to?: string;
	direction?: "back" | "forward";
	delta?: number;

	onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}

export type NavigateDirection = "back" | "forward";
export type NavigateButtonProps = {
	text?: string;
	Icon?: LucideIcon;
	iconSize?: number;
	iconPosition?: "left" | "right";
	to?: string;
	direction?: "back" | "forward";
	delta?: number;
	onClick?: () => void;
	className?: string;
};

export interface BadgeProps {
	children?: React.ReactNode;
	/** Backend status, e.g. "CLARIFICATION_REQUESTED". Tone + label come from components/common/status.ts. */
	status?: string | null;
	/** Explicit tone: success · danger · warning · pending · info · neutral · brand/primary · outline. */
	variant?: string | null;
	text?: string;
	/** Adds a tone icon before the label. */
	withIcon?: boolean;
	size?: "sm" | "md";
	className?: string;
	/** Specific icon. Replaces the tone icon and shows even without withIcon. */
	icon?: LucideIcon;
}

export interface AvatarProps {
	firstName: string;
	lastName?: string;
	imageUrl?: string;
	size?: "sm" | "md" | "lg" | "xs";
	className?: string;
	isTooltip?: boolean;
}

export type AlertVariant = "success" | "warning" | "error" | "info";

export type AlertType = "banner" | "box";

export type AlertAction = {
	label: string;
	onClick: () => void;
};

export type AlertCardProps = {
	variant: AlertVariant;
	type?: AlertType;
	title: string;
	/** Text, or richer content such as a link. */
	description?: React.ReactNode;
	/** Extra content under the description, e.g. a list of missing fields. */
	children?: React.ReactNode;
	/** Heading level for the title, to fit the page outline. Default h3. */
	titleAs?: "h2" | "h3" | "h4" | "p";
	className?: string;
	id?: string;
	primaryAction?: AlertAction;
	secondaryAction?: AlertAction;
	dismissible?: boolean;
	autoHideMs?: number;
	onDismiss?: () => void;
};
export interface AccordionItem {
	id: string;
	title: React.ReactNode;
	content: React.ReactNode;
}

export interface AccordionProps {
	items?: AccordionItem[];
	allowMultiple?: boolean;
	defaultOpen?: string[];
	children?: React.ReactNode;
	childrenTitle?: string;
}

export interface FieldConfig {
	label: string;
	value?: React.ReactNode;
	span?: number;
}

export interface ProfileHeader {
	avatar?: string;
	title?: string;
	subtitle?: string;
}

export interface ProfileCardRendererProps {
	title?: string;
	fields: FieldConfig[];
	header?: ProfileHeader;
	onEdit?: () => void;
	editable?: boolean;
}
