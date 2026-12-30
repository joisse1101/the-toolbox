// A tiny stand-in for ReactDOM: turns a stand-in element into DOM nodes.
window.ReactDOM = {
  toNode(element) {
    if (element === null || element === undefined || element === false) return document.createTextNode('');
    if (typeof element !== 'object') return document.createTextNode(String(element));
    if (typeof element.type === 'function') return this.toNode(element.type({ ...element.props, children: element.children }));
    const node = document.createElement(element.type);
    for (const [name, value] of Object.entries(element.props)) node.setAttribute(name === 'className' ? 'class' : name, value);
    for (const child of element.children) node.appendChild(this.toNode(child));
    return node;
  },
};
