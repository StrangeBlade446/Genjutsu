import React from "react";
import { ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  description?: string;
  error?: string;
  options?: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      description,
      error,
      options,
      className = "",
      children,
      id,
      disabled,
      ...props
    },
    ref
  ) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-[#17191D] font-sans"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            className={`w-full appearance-none bg-white border text-xs font-sans text-[#17191D] rounded-2xl px-3.5 py-2.5 pr-10 focus:outline-none focus:ring-2 focus:ring-[#C52B3A] focus:border-[#C52B3A] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-sm ${
              error ? "border-[#C52B3A]" : "border-[#E4E7EC] hover:border-[#AEB8C3]"
            } ${className}`}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className="bg-white text-[#17191D] py-1"
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-[#667085]">
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
        {description && !error && (
          <p className="text-[11px] text-[#667085] font-sans">{description}</p>
        )}
        {error && (
          <p className="text-[11px] text-[#C52B3A] font-mono">{error}</p>
        )}
      </div>
    );
  }
);

Select.displayName = "Select";
