// Part of the page script: which elements are a use of a design system component. A component drawn by the system's own script is told by
// React's record of what drew the element, with the settings the screen passed, and never by its classes; a component that is only
// classes is told by the element and classes of its examples. See walk-paint.mjs for how it runs.

/* global window */

// -> 'button.danger.primary', or null for an element without classes, which says nothing about what it is.
export function signatureOf(tag, classes) {
  return classes.length ? `${tag}.${[...new Set(classes)].sort().join('.')}` : null;
}

// -> the component of the library that drew the element itself, the outermost when one draws through another, or null.
export function drawnBy(element, library) {
  const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'));
  let found = null;
  for (let fiber = key && element[key].return; fiber && typeof fiber.type !== 'string'; fiber = fiber.return) {
    const entry = library.find(([, type]) => type === fiber.type || type === fiber.elementType);
    if (entry) found = { component: entry[0], fiber };
  }
  return found;
}

// Of the components that claim an element by its classes, those it fits most closely: one whose own element the element holds goes
// before one that claims the element alone. -> their names
export function claimants(element, claims) {
  const held = claims.filter((claim) => claim.needs && element.querySelector(`.${claim.needs}`));
  return (held.length ? held : claims.filter((claim) => !claim.needs)).map((claim) => claim.component);
}

// `options` is { namespace, names: [component], classes: { signature: [{ component, needs }] } }. -> a function that gives for an element
// { component, settings, id } or { component: null, unclear: true }, or null. `many` is set on a use that draws several elements.
export function mountFinder({ namespace, names = [], classes = {} }) {
  const library = Object.entries(window[namespace] ?? {}).filter(([name]) => names.includes(name));
  const seen = new Map();
  return (element) => {
    const drawn = drawnBy(element, library);
    if (drawn) {
      const known = seen.get(drawn.fiber) ?? seen.get(drawn.fiber.alternate);
      if (known) {
        known.many = true;
        return known;
      }
      const settings = Object.fromEntries(Object.entries(drawn.fiber.memoizedProps ?? {})
        .filter(([name, value]) => name !== 'children' && ['string', 'number', 'boolean'].includes(typeof value)));
      const mount = { component: drawn.component, settings, id: seen.size };
      seen.set(drawn.fiber, mount);
      return mount;
    }
    const signature = signatureOf(element.localName, typeof element.className === 'string' ? element.className.split(/\s+/).filter(Boolean) : []);
    const found = signature && signature in classes ? claimants(element, classes[signature]) : [];
    if (!found.length) return null;
    return found.length > 1 ? { component: null, unclear: true } : { component: found[0], settings: {} };
  };
}
