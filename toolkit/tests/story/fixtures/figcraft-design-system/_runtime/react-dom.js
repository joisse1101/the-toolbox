// A tiny stand-in for ReactDOM. As React does, it leaves on each element the component and settings that drew it.
function draw(node, fiber) {
  if (typeof node !== 'object') return document.createTextNode(String(node));
  if (typeof node.type === 'function') return draw(node.type(node.props), { type: node.type, memoizedProps: node.props, return: fiber });
  const element = document.createElement(node.type);
  if (node.props.className) element.className = node.props.className;
  const own = { type: node.type, return: fiber };
  element.__reactFiber$mock = own;
  for (const child of node.props.children) element.append(draw(child, own));
  return element;
}
window.ReactDOM = { createRoot: (mount) => ({ render: (node) => mount.append(draw(node, null)) }) };
