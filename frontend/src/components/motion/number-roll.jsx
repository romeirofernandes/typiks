// Odometer number: each digit is a 0-9 strip that slides to its value.
// Adapted from React Bits "Counter" (reactbits.dev, MIT + Commons Clause,
// (c) David Haz): kept its two good ideas, digits keyed by place value so the
// ones column stays the ones column when the number grows, and a short fade
// mask top/bottom; dropped the formatter/locale machinery since callers here
// pass an already formatted string ("1,204", "62.5%", "—").
// CSS transforms only (off the main thread), 320ms ease-out; for stats that
// change occasionally (results, profile, dashboard), never for live typing.
// Reduced motion: values just swap.
import { cn } from "@/lib/utils";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const MASK =
  "linear-gradient(to bottom, transparent 0, #000 0.12em, #000 calc(100% - 0.12em), transparent 100%)";

function DigitColumn({ digit }) {
  return (
    <span className="relative inline-block h-[1lh] overflow-hidden" style={{ maskImage: MASK, WebkitMaskImage: MASK }}>
      {/* sizer keeps the column one digit wide in the line */}
      <span className="invisible">0</span>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-[320ms] ease-out motion-reduce:transition-none"
        style={{ transform: `translateY(${-digit * 10}%)` }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1lh] text-center">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

export function NumberRoll({ value, className }) {
  const text = String(value ?? "");
  const chars = [...text];
  // place from the right, so keys survive the number gaining a digit
  let place = chars.filter((c) => c >= "0" && c <= "9").length;
  return (
    <span className={cn("inline-flex whitespace-nowrap tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex">
        {chars.map((char, index) => {
          if (char >= "0" && char <= "9") {
            place -= 1;
            return <DigitColumn key={`d${place}`} digit={Number(char)} />;
          }
          return (
            <span key={`s${index}-${char}`} className="inline-block">
              {char}
            </span>
          );
        })}
      </span>
    </span>
  );
}
