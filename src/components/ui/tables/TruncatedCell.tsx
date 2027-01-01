/**
 * A single-line, ellipsis-truncated table cell with the full text
 * available via the native title tooltip on hover/focus. Pulled out as
 * its own component because two separate tables (BPContact.tsx's
 * editable Contacts table and BusinessPartnerAnalyticsPage.tsx's
 * read-only Contacts rollup) both needed the exact same truncate +
 * hover-for-full-text rendering for a free-text column (Key
 * Information) — keeping one implementation instead of two identical
 * inline spans.
 */
type TruncatedCellProps = {
  text: string | null | undefined;
  /** Shown when there is no text. Defaults to the app's usual "--". */
  emptyValue?: string;
  /** Max width before the text is clipped with an ellipsis. */
  maxWidth?: number | string;
  className?: string;
};

const TruncatedCell = ({
  text,
  emptyValue = "--",
  maxWidth = 200,
  className = "",
}: TruncatedCellProps) => {
  const trimmed = text?.trim();

  if (!trimmed) {
    return <span className={className}>{emptyValue}</span>;
  }

  return (
    <span
      className={["truncated-cell", className].filter(Boolean).join(" ")}
      style={{
        display: "inline-block",
        maxWidth,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        verticalAlign: "bottom",
      }}
      title={trimmed}
    >
      {trimmed}
    </span>
  );
};

export default TruncatedCell;
