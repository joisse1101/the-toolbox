// A tiny stand-in for React: an element is a plain object. It is enough for the mock components.
window.React = {
  createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
};
