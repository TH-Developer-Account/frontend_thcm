import React from "react";
import { Filter, ChevronDown, Check, X } from "lucide-react";
import type {
  BPListingFilters,
  BusinessPartnerOfficeType,
} from "../utils/bp.types";

// Shared label/value shape the three option lists (status, bpType, officeType)
// all use — matches SelectOption<T> already defined in bp.types.ts.
interface OptionItem {
  label: string;
  value: string;
}

interface BPFilterDropdownProps {
  filters: BPListingFilters;
  onChange: (updated: Partial<BPListingFilters>) => void;
  onClearAll: () => void;
  activeFilterCount: number;
  statusOptions: readonly OptionItem[];
  bpTypeOptions: readonly OptionItem[];
  officeTypeOptions: readonly OptionItem[];
}

// Section label: xs, sentence case, secondary text — the design-system fix
// for the old "2xs uppercase muted" FilterDropdown section labels.
function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="filter-dropdown-section-label">{children}</div>;
}

// One role="checkbox" option row: visual box is purely decorative
// (pointer-events: none), the button itself carries the checkbox semantics —
// this is the pattern components.css's .filter-dropdown-option-box already
// implements, so no nested <Checkbox> component is needed here.
function CheckboxOption({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={
        checked
          ? "filter-dropdown-option filter-dropdown-option-selected"
          : "filter-dropdown-option"
      }
      onClick={onToggle}
    >
      <span className="filter-dropdown-option-checkbox">
        <span
          className={
            checked
              ? "filter-dropdown-option-box is-checked"
              : "filter-dropdown-option-box"
          }
        >
          {checked && <Check />}
        </span>
      </span>
      <span className="filter-dropdown-option-label">{label}</span>
    </button>
  );
}

export default function BPFilterDropdown({
  filters,
  onChange,
  onClearAll,
  activeFilterCount,
  statusOptions,
  bpTypeOptions,
  officeTypeOptions,
}: BPFilterDropdownProps) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const toggleArrayFilter = (
    key: "status" | "bpType" | "officeType",
    value: string,
  ) => {
    const current = filters[key];
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    onChange({ [key]: next } as Partial<BPListingFilters>);
  };

  return (
    <div
      ref={rootRef}
      className={
        open ? "filter-dropdown filter-dropdown-open" : "filter-dropdown"
      }
    >
      <button
        type="button"
        className="filter-dropdown-trigger button-base button-filter"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <Filter />
        <span className="button-label">Filters</span>
        {activeFilterCount > 0 && (
          <span className="filter-dropdown-count">{activeFilterCount}</span>
        )}
        <ChevronDown
          className={
            open
              ? "filter-dropdown-trigger-chevron filter-dropdown-trigger-chevron-open"
              : "filter-dropdown-trigger-chevron"
          }
        />
      </button>

      {open && (
        <div
          className="filter-dropdown-panel"
          role="dialog"
          aria-label="Filters"
        >
          <div className="filter-dropdown-panel-header">
            <div className="filter-dropdown-panel-heading">
              <Filter />
              <span>Filters</span>
            </div>
            <div className="filter-dropdown-panel-header-actions">
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="filter-dropdown-clear"
                  onClick={onClearAll}
                >
                  Clear all
                </button>
              )}
              <button
                type="button"
                className="filter-dropdown-close"
                aria-label="Close filters"
                onClick={() => setOpen(false)}
              >
                <X />
              </button>
            </div>
          </div>

          <div className="filter-dropdown-panel-content">
            <div className="filter-dropdown-section">
              <SectionLabel>Status</SectionLabel>
              <div className="filter-dropdown-options filter-dropdown-options-single">
                {statusOptions.map((option) => (
                  <CheckboxOption
                    key={option.value}
                    label={option.label}
                    checked={filters.status.includes(option.value)}
                    onToggle={() => toggleArrayFilter("status", option.value)}
                  />
                ))}
              </div>
            </div>

            <div className="filter-dropdown-section">
              <SectionLabel>Business partner type</SectionLabel>
              <div className="filter-dropdown-options filter-dropdown-options-single">
                {bpTypeOptions.map((option) => (
                  <CheckboxOption
                    key={option.value}
                    label={option.label}
                    checked={filters.bpType.includes(option.value)}
                    onToggle={() => toggleArrayFilter("bpType", option.value)}
                  />
                ))}
              </div>
            </div>

            <div className="filter-dropdown-section">
              <SectionLabel>Office type</SectionLabel>
              <div className="filter-dropdown-options filter-dropdown-options-single">
                {officeTypeOptions.map((option) => (
                  <CheckboxOption
                    key={option.value}
                    label={option.label}
                    checked={filters.officeType.includes(option.value)}
                    onToggle={() =>
                      toggleArrayFilter("officeType", option.value)
                    }
                  />
                ))}
              </div>
            </div>

            <div className="filter-dropdown-section">
              <SectionLabel>Key account</SectionLabel>
              <div className="filter-dropdown-options filter-dropdown-options-single">
                <CheckboxOption
                  label="Key account only"
                  checked={filters.isKeyAccount}
                  onToggle={() =>
                    onChange({ isKeyAccount: !filters.isKeyAccount })
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
