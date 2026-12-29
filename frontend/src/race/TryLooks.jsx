import { ViewIcon } from "hugeicons-react";
import { MorphModal, MorphModalContent, MorphModalTrigger } from "@/components/motion/morph-modal";
import { Key } from "@/components/ui/key";
import { LookChoices } from "./LookChoices";
import { RivalCursor } from "./RivalCursor";

/** After a race, for everyone who never looked in their profile: it can look different. */
export function TryLooks() {
  return (
    <MorphModal>
      <MorphModalTrigger><button type="button" className="race-quiet"><ViewIcon size={18} aria-hidden="true" />Race look <Key k="K" /></button></MorphModalTrigger>
      <MorphModalContent label="Race look" closeButton className="max-w-5xl">
        <div className="grid gap-5 p-4 sm:p-6" data-hot>
          <h2 className="flex items-center gap-2.5 text-xl font-medium">Race look <Key k="K" /></h2>
          <LookChoices className="lg:auto-rows-[18rem]" />
          <RivalCursor />
        </div>
      </MorphModalContent>
    </MorphModal>
  );
}
