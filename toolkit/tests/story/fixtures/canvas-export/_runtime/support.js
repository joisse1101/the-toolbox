// A stand-in for the canvas runtime: it fills {{ }} holes, <sc-for>, <x-import> and <dc-import> of the mock screens. A value it has no
// answer for stays as {{ name }}, and a component whose global does not exist draws nothing.
(() => {
  window.DCLogic = class {
    constructor(props) {
      this.props = props;
    }
    renderVals() {
      return {};
    }
  };

  const HOLE = /\{\{\s*([\w$.]+)\s*\}\}/g;
  const lookUp = (values, name) => name.split('.').reduce((value, key) => value?.[key], values);
  const fill = (text, values) => text.replace(HOLE, (hole, name) => String(lookUp(values, name) ?? hole));

  function valuesOf(page, given) {
    const script = page.querySelector('script[data-dc-script]');
    if (!script) return given;
    const props = {};
    for (const [key, setting] of Object.entries(JSON.parse(script.getAttribute('data-props') || '{}'))) props[key] = setting.default;
    Object.assign(props, given);
    const Component = new Function('DCLogic', `${script.textContent}\nreturn Component;`)(window.DCLogic);
    return { ...props, ...new Component(props).renderVals() };
  }

  function render(node, values) {
    if (node.nodeType === Node.TEXT_NODE) {
      node.textContent = fill(node.textContent, values);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.localName === 'helmet') return;
    if (node.localName === 'sc-for') return renderList(node, values);
    if (node.localName === 'x-import') return renderComponent(node, values);
    if (node.localName === 'dc-import') return renderScreen(node, values);
    for (const attribute of node.attributes) attribute.value = fill(attribute.value, values);
    for (const child of [...node.childNodes]) render(child, values);
  }

  function renderList(node, values) {
    const list = lookUp(values, (node.getAttribute('list') || '').replace(/[{}\s]/g, '')) || [];
    for (const item of list) {
      const copy = node.cloneNode(true);
      for (const child of [...copy.childNodes]) {
        node.before(child);
        render(child, { ...values, [node.getAttribute('as')]: item });
      }
    }
    node.remove();
  }

  function renderComponent(node, values) {
    const component = lookUp(window, node.getAttribute('component-from-global-scope') || '');
    const props = {};
    for (const { name, value } of node.attributes) if (name !== 'component-from-global-scope') props[name] = fill(value, values);
    for (const child of [...node.childNodes]) render(child, values);
    if (component) node.replaceWith(window.ReactDOM.toNode(window.React.createElement(component, props, node.textContent.trim())));
    else node.remove();
  }

  async function renderScreen(node, values) {
    const reply = await fetch(`./${node.getAttribute('name')}.dc.html`);
    if (!reply.ok) return;
    const page = new DOMParser().parseFromString(await reply.text(), 'text/html');
    const given = {};
    for (const { name, value } of node.attributes) if (name !== 'name') given[name] = fill(value, values);
    const template = page.querySelector('x-dc');
    node.replaceChildren(...[...template.childNodes].map((child) => document.importNode(child, true)));
    const own = valuesOf(page, given);
    for (const child of [...node.childNodes]) render(child, own);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const template = document.querySelector('x-dc');
    if (template) render(template, valuesOf(document, {}));
  });
})();
