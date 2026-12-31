window.MockLink = (() => {
  const h = (tag, props, ...children) => React.createElement(tag, props, ...children);
  const MockIcon = (props) => h('span', { className: 'mock-icon mock-icon-' + props.name });
  const MockButton = (props) => {
    const inner = props.icon ? [h(MockIcon, { name: props.icon }), h('span', {}, ...props.children)] : props.children;
    return h('button', { className: 'mock-button mock-button-' + (props.tone || 'plain') }, ...inner);
  };
  return { MockIcon, MockButton };
})();
