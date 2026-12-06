import React, { useMemo } from 'react';
import {
  MagnifyingGlassIcon,
  TagIcon,
  MapPinIcon,
  BuildingLibraryIcon,
  ArrowsUpDownIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import CustomSelect, { type SelectOption } from '../common/CustomSelect';
import type { PostFilterState, PostSortOrder } from '../../types/dashboard';
import { DEFAULT_POST_FILTERS } from '../../utils/dashboardPostHelpers';

export interface PostFiltersBarProps {
  filters: PostFilterState;
  onFiltersChange: (nextFilters: PostFilterState) => void;
  regions: string[];
  departments: string[];
  onReset?: () => void;
  idPrefix?: string;
  className?: string;
}

const POST_TYPE_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'All Types' },
  { value: 'feedback', label: 'Feedback' },
  { value: 'complaint', label: 'Complaint' },
  { value: 'suggestion', label: 'Suggestion' },
  { value: 'public', label: 'Public' },
];

const SORT_OPTIONS: SelectOption<PostSortOrder>[] = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
];

const PostFiltersBar: React.FC<PostFiltersBarProps> = ({
  filters,
  onFiltersChange,
  regions,
  departments,
  onReset,
  idPrefix = 'dashboard-posts',
  className = '',
}) => {
  const regionOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: 'All Regions' },
      ...regions.map((region) => ({ value: region, label: region })),
    ],
    [regions]
  );

  const departmentOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: 'All Departments' },
      ...departments.map((department) => ({ value: department, label: department })),
    ],
    [departments]
  );

  const hasActiveFilters =
    filters.searchQuery.trim() !== '' ||
    filters.postType !== 'all' ||
    filters.region !== 'all' ||
    filters.department !== 'all' ||
    filters.sortBy !== 'newest';

  const handleReset = (): void => {
    if (onReset) {
      onReset();
      return;
    }
    onFiltersChange({ ...DEFAULT_POST_FILTERS });
  };

  const searchInputId = `${idPrefix}-search`;

  return (
    <div className={`flex flex-col gap-y-3 ${className}`}>
      <div className="w-full">
        <label
          htmlFor={searchInputId}
          className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1"
        >
          Search Posts
        </label>
        <div className="relative">
          <input
            id={searchInputId}
            type="text"
            placeholder="Search posts..."
            aria-label="Search posts"
            value={filters.searchQuery}
            onChange={(e) =>
              onFiltersChange({ ...filters, searchQuery: e.target.value })
            }
            className="w-full h-11 pl-10 pr-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <MagnifyingGlassIcon
            className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 dark:text-slate-400 pointer-events-none"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <CustomSelect
          id={`${idPrefix}-type`}
          className="w-full"
          label="Type"
          value={filters.postType}
          onChange={(postType) => onFiltersChange({ ...filters, postType })}
          options={POST_TYPE_OPTIONS}
          icon={TagIcon}
        />

        <CustomSelect
          id={`${idPrefix}-region`}
          className="w-full"
          label="Region"
          value={filters.region}
          onChange={(region) => onFiltersChange({ ...filters, region })}
          options={regionOptions}
          icon={MapPinIcon}
        />

        <CustomSelect
          id={`${idPrefix}-department`}
          className="w-full"
          label="Department"
          value={filters.department}
          onChange={(department) => onFiltersChange({ ...filters, department })}
          options={departmentOptions}
          icon={BuildingLibraryIcon}
        />

        <CustomSelect<PostSortOrder>
          id={`${idPrefix}-sort`}
          className="w-full"
          label="Sort"
          value={filters.sortBy}
          onChange={(sortBy) => onFiltersChange({ ...filters, sortBy })}
          options={SORT_OPTIONS}
          icon={ArrowsUpDownIcon}
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleReset}
          disabled={!hasActiveFilters}
          aria-label="Reset post filters"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <ArrowPathIcon className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Filters
        </button>
      </div>
    </div>
  );
};

export default PostFiltersBar;
