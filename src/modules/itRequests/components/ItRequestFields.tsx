// Thin react-hook-form wrappers over the shared form components, used by the
// IT request forms. Each control carries `name`, so FormValidationSummary and
// focusFieldByName can scroll to and focus it.
import type { ComponentProps } from "react";
import { Controller, get, useFormContext } from "react-hook-form";

import Checkbox from "../../../components/forms/Checkbox";
import FormInput from "../../../components/forms/FormInput";
import MultiSelectInput from "../../../components/forms/MultiSelectInput";
import Radio from "../../../components/forms/Radio";
import SelectInput from "../../../components/forms/SelectInput";
import TextareaInput from "../../../components/forms/TextareaInput";

type Option = { label: string; value: string };

const useFieldError = (name: string): string | undefined => {
	const {
		formState: { errors },
	} = useFormContext();
	return (get(errors, name) as { message?: string } | undefined)?.message;
};

type ItInputProps = Omit<ComponentProps<typeof FormInput>, "name" | "error"> & {
	name: string;
};

export const ItInput = ({ name, ...props }: ItInputProps) => {
	const { register } = useFormContext();
	return (
		<FormInput {...props} {...register(name)} error={useFieldError(name)} />
	);
};

type ItTextareaProps = Omit<
	ComponentProps<typeof TextareaInput>,
	"name" | "error"
> & { name: string };

export const ItTextarea = ({ name, ...props }: ItTextareaProps) => {
	const { register } = useFormContext();
	return (
		<TextareaInput {...props} {...register(name)} error={useFieldError(name)} />
	);
};

type ItSelectProps = {
	name: string;
	label: string;
	options: Option[];
	required?: boolean;
	optional?: boolean;
	placeholder?: string;
	isDisabled?: boolean;
	isLoading?: boolean;
	isClearable?: boolean;
};

export const ItSelect = ({ name, options, ...props }: ItSelectProps) => {
	const { control } = useFormContext();
	const error = useFieldError(name);
	return (
		<Controller
			name={name}
			control={control}
			render={({ field }) => (
				<SelectInput
					{...props}
					name={name}
					inputId={name}
					options={options}
					value={options.find((option) => option.value === field.value) ?? null}
					onChange={(option: Option | null) =>
						field.onChange(option?.value ?? "")
					}
					onBlur={field.onBlur}
					error={error}
				/>
			)}
		/>
	);
};

type ItMultiSelectProps = {
	name: string;
	label: string;
	options: Option[];
	placeholder?: string;
};

/** Form value is string[] of option values. */
export const ItMultiSelect = ({ name, options, ...props }: ItMultiSelectProps) => {
	const { control } = useFormContext();
	const error = useFieldError(name);
	return (
		<Controller
			name={name}
			control={control}
			render={({ field }) => {
				const selected: string[] = field.value ?? [];
				return (
					<MultiSelectInput
						{...props}
						name={name}
						inputId={name}
						options={options}
						value={options.filter((option) => selected.includes(option.value))}
						onValueChange={({ value }) =>
							field.onChange(value.map((option) => String(option.value)))
						}
						error={error}
					/>
				);
			}}
		/>
	);
};

type ItRadioProps = {
	name: string;
	groupLabel: string;
	options: ReadonlyArray<Option>;
	required?: boolean;
};

export const ItRadio = ({ name, options, ...props }: ItRadioProps) => {
	const { control } = useFormContext();
	const error = useFieldError(name);
	return (
		<Controller
			name={name}
			control={control}
			render={({ field }) => (
				<Radio
					{...props}
					name={name}
					options={[...options]}
					selectedValue={field.value}
					onChange={field.onChange}
					error={error}
				/>
			)}
		/>
	);
};

type ItCheckboxProps = {
	name: string;
	label: string;
	helperText?: string;
	onCheckedChange?: (checked: boolean) => void;
};

export const ItCheckbox = ({
	name,
	label,
	helperText,
	onCheckedChange,
}: ItCheckboxProps) => {
	const { control } = useFormContext();
	return (
		<Controller
			name={name}
			control={control}
			render={({ field }) => (
				<Checkbox
					name={name}
					label={label}
					helperText={helperText}
					isTooltip={false}
					checked={Boolean(field.value)}
					onChange={(checked) => {
						field.onChange(checked);
						onCheckedChange?.(checked);
					}}
				/>
			)}
		/>
	);
};
