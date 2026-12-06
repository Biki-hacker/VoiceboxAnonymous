import React, { Fragment } from 'react';
import { Listbox, Transition } from '@headlessui/react';
import { HiCheck, HiSelector } from 'react-icons/hi';

export interface RoleOption {
  id: number;
  name: string;
  value: string;
}

const SIGNUP_ROLES: RoleOption[] = [
  { id: 1, name: 'Admin', value: 'admin' },
  { id: 2, name: 'Employee', value: 'employee' },
];

export interface RoleSelectorProps {
  role: string;
  onChange: (value: string) => void;
  fromPricing: boolean;
  showRoleError: boolean;
  onClearError: () => void;
  placeholder?: string;
  includeHiddenInput?: boolean;
  compact?: boolean;
}

const RoleSelector: React.FC<RoleSelectorProps> = ({
  role,
  onChange,
  fromPricing,
  showRoleError,
  onClearError,
  placeholder = 'Choose your role',
  includeHiddenInput = false,
  compact = false,
}) => {
  const paddingY = compact ? 'py-2' : 'py-2.5';

  return (
    <div>
      {fromPricing ? (
        <div className="relative">
          <div
            className={`relative w-full rounded-lg bg-gray-800/50 ${paddingY} pl-3 pr-10 text-left border border-gray-700 text-sm text-gray-400`}
          >
            Admin (required for organization setup)
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
              <HiSelector className="h-4 w-4 text-gray-600" aria-hidden="true" />
            </span>
          </div>
          {includeHiddenInput && <input type="hidden" name="role" value="admin" />}
        </div>
      ) : (
        <Listbox
          value={role}
          onChange={(value: string) => {
            onChange(value);
            onClearError();
          }}
        >
          <div className="relative" onClick={onClearError}>
            <Listbox.Button
              className={`relative w-full cursor-default rounded-lg bg-gray-800 ${paddingY} pl-3 pr-10 text-left border border-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-opacity-75 text-sm`}
            >
              <span className={`block truncate ${!role ? 'text-gray-400' : ''}`}>
                {role ? SIGNUP_ROLES.find((r) => r.value === role)?.name : placeholder}
              </span>
              <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                <HiSelector className="h-4 w-4 text-gray-400" aria-hidden="true" />
              </span>
            </Listbox.Button>
            <Transition
              as={Fragment}
              leave="transition ease-in duration-100"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
            >
              <Listbox.Options
                className={`absolute mt-1 max-h-60 w-full overflow-auto rounded-md bg-gray-800 py-1 ${
                  compact ? 'text-sm' : 'text-base'
                } shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-10`}
              >
                {SIGNUP_ROLES.map((roleItem) => (
                  <Listbox.Option
                    key={roleItem.id}
                    className={({ active }) =>
                      `relative cursor-default select-none py-2 pl-10 pr-4 ${
                        active ? 'bg-blue-600 text-white' : 'text-gray-300'
                      }`
                    }
                    value={roleItem.value}
                  >
                    {({ selected }) => (
                      <>
                        <span
                          className={`block truncate ${
                            selected ? 'font-medium' : 'font-normal'
                          }`}
                        >
                          {roleItem.name}
                        </span>
                        {selected ? (
                          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-blue-400">
                            <HiCheck
                              className={compact ? 'h-4 w-4' : 'h-5 w-5'}
                              aria-hidden="true"
                            />
                          </span>
                        ) : null}
                      </>
                    )}
                  </Listbox.Option>
                ))}
              </Listbox.Options>
            </Transition>
          </div>
        </Listbox>
      )}
      {showRoleError && <p className="mt-1 text-sm text-red-500">Please select a role</p>}
    </div>
  );
};

export default RoleSelector;
