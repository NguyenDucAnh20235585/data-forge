import type { ComponentPropsWithoutRef } from "react";

type OutlineButtonProps = ComponentPropsWithoutRef<"button">;

export default function OutlineButton({
  className = "",
  type = "button",
  ...props
}: OutlineButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`rounded-md border border-control-outline bg-surface inline-flex h-11 items-center justify-center px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  );
}
