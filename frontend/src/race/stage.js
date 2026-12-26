import { LOOKS } from "./looks";
import { Page } from "./page";
import { Tape } from "./tape";

/** The text and the carets of a race, drawn the way you chose. `flag` is the other one's face; leave it out when you race alone. */
export function stageFor(look, root, text, flag) {
  const { page, lane, band } = LOOKS[look];
  return page ? new Page(root, text, { flag }) : new Tape(root, text, { lane: lane && Boolean(flag), band, flag });
}
