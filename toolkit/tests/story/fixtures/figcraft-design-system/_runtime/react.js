// A tiny stand-in for React, enough for the made-up previews.
window.React = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.flat() } }),
};
