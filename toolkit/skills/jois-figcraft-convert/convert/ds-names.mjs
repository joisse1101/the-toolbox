// The name of each example of a component: from its settings, else its classes, else its label, with a number when two are the same.

const WORD = /^[\w-]{1,24}$/;
// Settings that hold a text of the example, which says nothing about its look.
const TEXT_SETTINGS = /^(label|title|text|name|id|key|message|value|placeholder|help|error|detail|description)/i;

const choicesOf = (settings) => {
  const found = Object.entries(settings).flatMap(([key, value]) => {
    if (value === true) return [key];
    return typeof value === 'string' && WORD.test(value) && !TEXT_SETTINGS.test(key) ? [value] : [];
  });
  // A component that has no other choice, such as an icon, is told apart by its name.
  return found.length || !WORD.test(settings.name ?? '') ? found : [settings.name];
};

// `examples` are [{ settings, classes, disabled, label, tag }] of one component. -> a name for each, all different.
export function variantNames(examples) {
  // A class that every example has does not tell them apart.
  const shared = examples.length > 1 ? examples[0].classes.filter((c) => examples.every((e) => e.classes.includes(c))) : [];
  const plain = examples.map((example) => {
    const own = [...example.classes.filter((c) => !shared.includes(c)), ...(example.disabled ? ['disabled'] : [])];
    const choices = choicesOf(example.settings);
    const words = choices.length ? choices : own.length ? own : [example.label || example.tag];
    // FigCraft reads "=" and "," in a variant's name as its own.
    return words.join(' ').replace(/[=,]+/g, ' ').replace(/\s+/g, ' ').trim() || example.tag;
  });
  const used = new Set();
  return plain.map((name) => {
    let unique = name;
    for (let n = 2; used.has(unique); n++) unique = `${name} ${n}`;
    used.add(unique);
    return unique;
  });
}
