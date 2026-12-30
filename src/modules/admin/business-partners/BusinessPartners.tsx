import React from "react";
import type { PaginationState } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import Button from "../../../components/common/Button";
import Card from "../../../components/common/Card";
import { SearchInput } from "../../../components/forms/SearchInput";
import { PageHeader } from "../../../components/ui/PageHeader";
import PageSectionLayout from "../../../layout/PageSectionLayout";

import BPTable from "./components/BPTable";
import BPFilterDropdown from "./components/BPFilterDropdown";
import { useBusinessPartnerListing } from "./hooks/useBusinessPartnerQueries";
import {
  BUSINESS_PARTNER_STATUS_OPTIONS,
  BUSINESS_PARTNER_TYPE_OPTIONS,
  EMPTY_BP_LISTING_FILTERS,
  OFFICE_TYPE_OPTIONS,
  type BPListingFilters,
  type BusinessPartner,
} from "./utils/bp.types";
import { useDebounce } from "../../../hooks/useDebounce";

const INITIAL_PAGINATION: PaginationState = {
  pageIndex: 0,
  pageSize: 10,
};

const countActiveFilters = (filters: BPListingFilters): number =>
  filters.status.length +
  filters.bpType.length +
  filters.officeType.length +
  (filters.isKeyAccount ? 1 : 0);

const BusinessPartners = () => {
  const navigate = useNavigate();

  const [search, setSearch] = React.useState("");
  const [filters, setFilters] = React.useState<BPListingFilters>(
    EMPTY_BP_LISTING_FILTERS,
  );
  const [pagination, setPagination] =
    React.useState<PaginationState>(INITIAL_PAGINATION);

  const debouncedSearch = useDebounce(search, 400);

  const { data, isLoading, isFetching, isError } = useBusinessPartnerListing({
    search: debouncedSearch,
    status: filters.status,
    bpType: filters.bpType,
    officeType: filters.officeType,
    isKeyAccount: filters.isKeyAccount || undefined,
    pageIndex: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
  });

  const handleSearchChange = React.useCallback((value: string) => {
    setSearch(value);
  }, []);

  const handleFiltersChange = React.useCallback(
    (updated: Partial<BPListingFilters>) => {
      setFilters((current) => ({ ...current, ...updated }));
    },
    [],
  );

  const handleClearAllFilters = React.useCallback(() => {
    setFilters(EMPTY_BP_LISTING_FILTERS);
  }, []);

  const activeFilterCount = React.useMemo(
    () => countActiveFilters(filters),
    [filters],
  );

  // Any change to search or filters invalidates the current page — same
  // reset-to-first-page behavior the search box already had, just now
  // shared with the filter bar instead of being search-only.
  React.useEffect(() => {
    setPagination((current) => {
      if (current.pageIndex === 0) {
        return current;
      }

      return {
        ...current,
        pageIndex: 0,
      };
    });
  }, [debouncedSearch, filters]);

  const handleView = React.useCallback(
    (partner: BusinessPartner) => {
      navigate(
        `/admin/business-partners/${encodeURIComponent(partner.id)}/view`,
      );
    },
    [navigate],
  );

  const handleCreate = React.useCallback(() => {
    navigate("/admin/business-partners/create");
  }, [navigate]);

  return (
    <PageSectionLayout>
      <PageHeader
        headerText="Business Partners"
        navigation={{
          variant: "breadcrumbs",
          ariaLabel: "Business partners page location",
          breadcrumbs: [
            {
              label: "Home Screen",
              href: "/",
            },
            {
              label: "Business Partners",
            },
          ],
          separator: "›",
        }}
      />

      <Card
        className="bp-listing-card"
        secondaryHeader={
          <div className="bp-listing-toolbar">
            <div className="bp-listing-search">
              <SearchInput
                value={search}
                onChange={handleSearchChange}
                placeholder="Search business partners"
                aria-label="Search business partners"
              />
            </div>

            {/*
							.bp-listing-toolbar is `justify-content: space-between` with
							exactly two children in mind (search on one end, actions on
							the other). Filters used to sit between them as a third
							sibling, which space-between centers rather than places next
							to Create New. Grouping it here with the Create New button
							keeps the toolbar a two-item layout, as the CSS expects.
						*/}
            <div className="bp-listing-action flex items-center gap-2">
              <BPFilterDropdown
                filters={filters}
                onChange={handleFiltersChange}
                onClearAll={handleClearAllFilters}
                activeFilterCount={activeFilterCount}
                statusOptions={BUSINESS_PARTNER_STATUS_OPTIONS}
                bpTypeOptions={BUSINESS_PARTNER_TYPE_OPTIONS}
                officeTypeOptions={OFFICE_TYPE_OPTIONS}
              />

              <Button
                type="button"
                text="Create New"
                Icon={Plus}
                iconPosition="left"
                iconSize={16}
                appearance="standard"
                variant="brand"
                size="sm"
                onClick={handleCreate}
              />
            </div>
          </div>
        }
      >
        <BPTable
          partners={data?.rows ?? []}
          pageCount={data?.totalPages ?? 0}
          pagination={pagination}
          onPaginationChange={setPagination}
          isLoading={isLoading}
          isFetching={isFetching}
          isError={isError}
          onView={handleView}
        />
      </Card>
    </PageSectionLayout>
  );
};

export default BusinessPartners;
