import { Fragment, useState, type FormEvent } from "react";

import Button from "../../../components/common/Button";
import FormInput from "../../../components/forms/FormInput";
import SelectInput from "../../../components/forms/SelectInput";

import {
  emptyFormValues,
  rowToFormValues,
  validateForm,
  type Feed,
  type FieldDef,
  type FieldName,
  type MasterDef,
  type StaticOption,
} from "./masters.config";
import type { MasterFormValues, MasterRow } from "./masters.types";

type MasterFormProps = {
  def: MasterDef;
  /** null = creating a new record. */
  row: MasterRow | null;
  isSaving: boolean;
  onSave: (values: MasterFormValues) => Promise<void>;
  /** Mobile: back to the list. Desktop: clears the selection. */
  onClose: () => void;
  /** The live GET /master-data feed, for "select" fields (e.g. Division). */
  feed: Feed;
  /**
   * Budget Master only — "Pull from SAP" header button. Left undefined by
   * every other master's render (MastersPage only passes it for
   * activeKey === "budgetMaster"), so this stays generic rather than
   * branching on which master is open.
   */
  onSyncFromSap?: () => Promise<void>;
  isSyncingFromSap?: boolean;
};

/**
 * A field's options come from exactly one source: a fixed list (`options`,
 * e.g. Budget Master's ZONAL/VERTICAL) or the live feed (`optionsFeedKey`,
 * e.g. Division). react-select needs a string value per option — feed ids
 * are always strings, and StaticOption is declared as one already.
 */
const fieldOptions = (feed: Feed, field: FieldDef): StaticOption[] =>
  field.options ??
  (feed[field.optionsFeedKey ?? ""] ?? []).map((option) => ({
    value: String(option.value),
    label: String(option.label ?? ""),
  }));

/**
 * Detail + edit form for one record. The parent gives it a `key` so
 * switching records resets the draft.
 */
export const MasterForm = ({
  def,
  row,
  isSaving,
  onSave,
  onClose,
  feed,
  onSyncFromSap,
  isSyncingFromSap,
}: MasterFormProps) => {
  const [values, setValues] = useState<MasterFormValues>(() =>
    row ? rowToFormValues(row) : emptyFormValues(),
  );
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});

  const isNew = row === null;

  const setField = (name: FieldName, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    if (errors[name])
      setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;

    const found = validateForm(def, values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      await onSave(values);
    } catch {
      // The page already toasted the server message; keep the draft.
    }
  };

  return (
    <form className="mh-form" onSubmit={handleSubmit} noValidate>
      <header className="mh-form-head">
        <button
          type="button"
          className="mh-back"
          onClick={onClose}
          aria-label={`Back to ${def.label}`}
        >
          ‹
        </button>
        <div className="mh-form-heading">
          <span className="mh-eyebrow">
            {def.label} · {isNew ? "New" : "Detail"}
          </span>
          <h2 className="mh-form-title">
            {row ? def.primary(row) : `New ${def.singular}`}
          </h2>
        </div>
        {/* Only once a record exists — a brand-new, unsaved budget has no
         * SAP code yet to pull figures with. */}
        {row && onSyncFromSap ? (
          <Button
            type="button"
            text={isSyncingFromSap ? "Pulling…" : "Pull from SAP"}
            appearance="standard"
            variant="outline"
            size="sm"
            disabled={isSaving || isSyncingFromSap}
            onClick={() => void onSyncFromSap()}
          />
        ) : null}
        <button
          type="button"
          className="mh-close"
          onClick={onClose}
          aria-label="Close details"
        >
          ×
        </button>
      </header>

      <div className="mh-form-body">
        <div className="mh-fields">
          {def.fields
            .filter((field) => !field.showIf || field.showIf(values))
            .map((field) => (
              <div
                key={field.name}
                className={field.wide ? "mh-field mh-field--wide" : "mh-field"}
              >
                {field.type === "select" ? (
                  (() => {
                    const options = fieldOptions(feed, field);
                    const selected =
                      options.find(
                        (option) => option.value === values[field.name],
                      ) ?? null;

                    return (
                      <SelectInput<StaticOption>
                        inputId={`master-${field.name}`}
                        name={field.name}
                        label={field.label}
                        required={field.required}
                        isDisabled={isSaving}
                        error={errors[field.name]}
                        options={options}
                        value={selected}
                        onChange={(option) =>
                          setField(field.name, option?.value ?? "")
                        }
                      />
                    );
                  })()
                ) : (
                  <FormInput
                    name={`master-${field.name}`}
                    label={field.label}
                    type={field.type ?? "text"}
                    value={values[field.name]}
                    required={field.required}
                    placeholder={field.placeholder}
                    maxLength={field.maxLength}
                    disabled={isSaving}
                    error={errors[field.name]}
                    onChange={(event) =>
                      setField(field.name, event.target.value)
                    }
                  />
                )}
              </div>
            ))}
        </div>

        {/*
         * Read-only comparison (e.g. Budget Master's SAP vs MAP) — only
         * once a record exists to show figures for; a brand-new record has
         * nothing to compare yet. Always disabled, regardless of isSaving:
         * these fields are never editable from this screen at all, not
         * just while a save is in flight.
         *
         * Each field is placed at an explicit grid-column/grid-row (from
         * its group's `column` and its own `row`) rather than relying on
         * DOM order, so two columns with different sets of rows (SAP has
         * a Total row MAP doesn't) still align by meaning — MAP's
         * Committed lines up with SAP's Committed, not with whatever
         * happens to be the second item in each array. On mobile the
         * container switches to a plain stacked flex column (see
         * masters-hub.css), where these grid-* styles have no effect and
         * items simply follow DOM order instead — heading then its own
         * fields, one group after another.
         */}
        {row && def.detailFieldGroups && def.detailFieldGroups.length > 0 ? (
          <div className="mh-detail-fields">
            <h3 className="mh-detail-fields-title">SAP vs MAP</h3>
            <div className="mh-detail-fields-columns">
              {def.detailFieldGroups.map((group) => (
                <Fragment key={group.heading}>
                  <span
                    className="mh-detail-fields-column-heading"
                    style={{ gridColumn: group.column, gridRow: 1 }}
                  >
                    {group.heading}
                  </span>
                  {group.fields.map((field) => (
                    <div
                      key={field.label}
                      className="mh-detail-fields-cell"
                      style={{
                        gridColumn: group.column,
                        gridRow: field.row + 1,
                      }}
                    >
                      <FormInput
                        name={`master-detail-${group.heading}-${field.label}`}
                        label={field.label}
                        type="text"
                        value={field.render(row)}
                        disabled
                        onChange={() => {}}
                      />
                    </div>
                  ))}
                </Fragment>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <footer className="mh-form-actions">
        <Button
          type="submit"
          text={
            isSaving
              ? "Saving…"
              : isNew
                ? `Create ${def.singular}`
                : "Save changes"
          }
          appearance="standard"
          variant="brand"
          size="sm"
          disabled={isSaving}
        />
        <Button
          type="button"
          text="Cancel"
          appearance="standard"
          variant="outline"
          size="sm"
          disabled={isSaving}
          onClick={onClose}
        />
      </footer>
    </form>
  );
};
