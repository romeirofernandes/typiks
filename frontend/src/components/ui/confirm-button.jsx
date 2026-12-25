import { MorphModal, MorphModalClose, MorphModalContent, MorphModalTrigger } from "@/components/motion/morph-modal";
import { Button } from "@/components/ui/button";
import { Key } from "@/components/ui/key";

/** A button for something you cannot take back. It asks first. */
export function ConfirmButton({ title, about, confirm, cancel, onConfirm, children, ...button }) {
  return (
    <MorphModal>
      <MorphModalTrigger><Button {...button}>{children}</Button></MorphModalTrigger>
      <MorphModalContent label={title}>
        <div className="p-6">
          <h2 className="text-xl font-medium">{title}</h2>
          <p className="mt-2 text-pretty text-foreground/80">{about}</p>
          <div className="mt-6 flex justify-end gap-2">
            <MorphModalClose><Button variant="ghost">{cancel} <Key k="Escape" /></Button></MorphModalClose>
            <MorphModalClose><Button variant="destructive" onClick={onConfirm}>{confirm} <Key k="Y" /></Button></MorphModalClose>
          </div>
        </div>
      </MorphModalContent>
    </MorphModal>
  );
}
