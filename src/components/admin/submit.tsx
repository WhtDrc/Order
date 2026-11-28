"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

type Props = Omit<ComponentProps<typeof Button>, "type">;

export function Submit({ children, ...props }: Props) {
  const { pending } = useFormStatus();
  return <Button {...props} type="submit" disabled={pending || props.disabled}>{pending ? "Menyimpan..." : children}</Button>;
}

/** Tombol hapus dengan konfirmasi. */
export function ConfirmSubmit({ message, children, ...props }: Props & { message: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      variant="danger" size="sm" {...props} type="submit" disabled={pending || props.disabled}
      onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}
    >
      {children}
    </Button>
  );
}
