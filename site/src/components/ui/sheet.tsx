import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { CloseIcon } from "../icons.tsx";
import { Button } from "./button.tsx";

/** A panel that comes in from the right, over the page. */
export function Sheet({ title, trigger, children }: { title: string; trigger: ReactNode; children: ReactNode }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-page/80 data-[state=closed]:animate-leave data-[state=open]:animate-enter" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,85vw)] flex-col border-l border-line bg-raised p-5 data-[state=closed]:animate-leave data-[state=open]:animate-enter"
        >
          <div className="flex h-11 items-center justify-between">
            <Dialog.Title className="text-heading font-semibold">{title}</Dialog.Title>
            <Dialog.Close asChild><Button kind="bare" size="icon" aria-label="Close" className="-mr-3"><CloseIcon /></Button></Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
