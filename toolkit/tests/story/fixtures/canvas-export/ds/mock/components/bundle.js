// The mock design system's components.
window.Mock = {
  Button: ({ variant, children }) => window.React.createElement('button', { className: `mock-button mock-button-${variant}` }, children),
};
