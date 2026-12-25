import { useState } from "react";
import { CenterMorphModal, CenterMorphModalContent } from "@/components/motion/center-morph-modal";
import { Button } from "@/components/ui/button";
import { Key } from "@/components/ui/key";

/** A button for something you cannot take back. It asks first. */
export function ConfirmButton({ title, about, confirm, cancel, onConfirm, children, ...button }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...button} onClick={() => setOpen(true)}>{children}</Button>
      <CenterMorphModal open={open} onOpenChange={setOpen}>
        <CenterMorphModalContent ariaLabel={title} showCloseButton={false}>
          <div className="p-6">
            <h2 className="text-xl font-medium">{title}</h2>
            <p className="mt-2 text-pretty text-foreground/80">{about}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>{cancel} <Key k="Escape" /></Button>
              <Button variant="destructive" onClick={() => { setOpen(false); onConfirm(); }}>{confirm} <Key k="Y" /></Button>
            </div>
          </div>
        </CenterMorphModalContent>
      </CenterMorphModal>
    </>
  );
}
