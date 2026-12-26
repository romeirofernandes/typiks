import { MorphModal, MorphModalClose, MorphModalContent, MorphModalTrigger } from "@/components/motion/morph-modal";
import { Key } from "@/components/ui/key";
import { LookChoices } from "./LookChoices";

/** After a race, for everyone who never looked in their profile: it can look different. */
export function TryLooks() {
  return (
    <MorphModal>
      <MorphModalTrigger><button type="button" className="race-quiet">Try another race look <Key k="K" /></button></MorphModalTrigger>
      <MorphModalContent label="Race look" className="max-w-5xl">
        <div className="grid gap-5 p-4 sm:p-6" data-hot>
          <div>
            <h2 className="flex items-center gap-2.5 text-xl font-medium">Race look <Key k="K" /></h2>
            <p className="mt-1 text-pretty text-foreground/75">Your next race looks like the one you pick. It is also in your profile, under Settings.</p>
          </div>
          <LookChoices className="lg:auto-rows-[18rem]" />
          <MorphModalClose><button type="button" className="race-btn justify-self-end max-sm:w-full">Done <Key k="Escape" /></button></MorphModalClose>
        </div>
      </MorphModalContent>
    </MorphModal>
  );
}
