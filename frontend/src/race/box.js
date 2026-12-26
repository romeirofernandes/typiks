export function box(parent, className) {
  const node = parent.appendChild(document.createElement("div"));
  node.className = className;
  return node;
}
