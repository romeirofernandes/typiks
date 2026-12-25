/** A few things to pick one of. Arrows move through them, like in any radio group. `children` draws one: (option, props). */
export function Choices({ label, options, value, onChange, className, children }) {
  const at = options.indexOf(value);
  const onKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (at + step + options.length) % options.length;
    onChange(options[next]);
    event.currentTarget.querySelectorAll("[role='radio']")[next].focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={className}>
      {options.map((option) => children(option, { type: "button", role: "radio", "aria-checked": option === value, tabIndex: option === value ? 0 : -1, onClick: () => onChange(option) }))}
    </div>
  );
}
