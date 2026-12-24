import { test } from 'node:test';
import assert from 'node:assert/strict';

import { findPrivateValue, replacePrivateValue } from '../../shared/docs/private-values.ts';
import type { PrivateValue } from '../../shared/docs/private-values.ts';

const lead = (value: string): PrivateValue => ({ value, placeholder: '<LEAD>' });

// The words of the text that the check refuses, or null.
const refused = (text: string, ...values: string[]) => {
  const match = findPrivateValue(text, values.map(lead));
  return match && text.slice(match.start, match.end);
};

const replaced = (text: string, ...values: PrivateValue[]) => {
  const match = findPrivateValue(text, values);
  return match ? replacePrivateValue(text, match) : text;
};

test('finds a whole word and names its value', () => {
  const values = [lead('carol')];
  const match = findPrivateValue('Ask carol about this', values);
  assert.deepEqual([match?.found, match?.start, match?.end], [values[0], 4, 9]);
});

test('passes a value that is only part of a longer word or number', () => {
  assert.equal(refused('Finish by 15 May', '5'), null);
  assert.equal(refused('carols, _carol and carol2', 'carol'), null);
});

test('takes punctuation as the border of a word', () => {
  assert.equal(refused("(carol's)", 'carol'), 'carol');
});

test('ignores letter case', () => {
  assert.equal(refused('Carol agreed', 'carol'), 'Carol');
  assert.equal(refused('ask ÉLODIE', 'élodie'), 'ÉLODIE');
});

test('asks for a border next to a letter of any language', () => {
  assert.equal(refused('écarol and caroló', 'carol'), null);
});

test('matches a value with spaces over a line break and more white space', () => {
  assert.equal(refused('Ask alice\njdoe today', 'alice jdoe'), 'alice\njdoe');
  assert.equal(refused('Ask alice  jdoe', ' alice  jdoe '), 'alice  jdoe');
});

test('takes characters that are special in a pattern as written', () => {
  assert.equal(refused('Paid $1.5 (net) in [A+B]*?', '$1.5 (net)'), '$1.5 (net)');
  assert.equal(refused('the [A+B]*? part', '[A+B]*?'), '[A+B]*?');
  assert.equal(refused('Paid 125 net', '1.5'), null);
});

test('finds a value at the start and at the end of the text', () => {
  assert.equal(refused('carol agreed', 'carol'), 'carol');
  assert.equal(refused('agreed with carol', 'carol'), 'carol');
  assert.equal(refused('carol', 'carol'), 'carol');
});

test('finds a Chinese, Japanese or Thai value inside a sentence', () => {
  assert.equal(refused('请王小明明天完成', '王小明'), '王小明');
  assert.equal(refused('これはアリスの仕事です', 'アリス'), 'アリス');
  assert.equal(refused('ถามอลิซก่อน', 'อลิซ'), 'อลิซ');
});

test('asks for a border only at an end that is not such a character', () => {
  assert.equal(refused('甲组A 完成', '组A'), '组A');
  assert.equal(refused('甲组AB 完成', '组A'), null);
});

test('finds a Latin name that touches a Chinese, Japanese, Korean or Thai character', () => {
  assert.equal(refused('请carol明天完成', 'carol'), 'carol');
  assert.equal(refused('carolさんの仕事', 'carol'), 'carol');
  assert.equal(refused('carol이 확인', 'carol'), 'carol');
  assert.equal(refused('ถามcarolก่อน', 'carol'), 'carol');
  assert.equal(refused('请carols明天完成', 'carol'), null);
});

test('matches both forms of an accented letter and replaces the right characters', () => {
  const composed = 'Zo\u00e9';
  const decomposed = 'Zoe\u0301';
  assert.equal(refused(`ask ${decomposed} now`, composed), decomposed);
  assert.equal(refused(`ask ${composed} now`, decomposed), composed);
  assert.equal(replaced(`e\u0301 ask ${decomposed} now`, lead(composed)), 'e\u0301 ask <LEAD> now');
  assert.equal(refused(`ask ${decomposed} now`, 'Zoe'), null);
});

test('takes the longest of two values where one holds the other', () => {
  const values = [{ value: 'alice', placeholder: '<DEV1>' }, { value: 'alice jdoe', placeholder: '<LEAD>' }];
  assert.equal(replaced('Ask alice jdoe', ...values), 'Ask <LEAD>');
  assert.equal(replaced('Ask alice', ...values), 'Ask <DEV1>');
});

test('takes the value given first when two are equally long', () => {
  const values = [lead('carol'), { value: 'carol', placeholder: '<DEV1>' }];
  assert.equal(findPrivateValue('carol', values)?.found, values[0]);
});

test('replaces every place of the value, after which the text passes', () => {
  const next = replaced('carol asked Carol; carols did not.', lead('carol'));
  assert.equal(next, '<LEAD> asked <LEAD>; carols did not.');
  assert.equal(findPrivateValue(next, [lead('carol')]), null);
});

test('does not take the name inside a placeholder as the value', () => {
  assert.equal(refused('Ask <LEAD> about this', 'lead'), null);
  assert.equal(replaced('lead or <LEAD>', lead('lead')), '<LEAD> or <LEAD>');
  assert.equal(findPrivateValue('Still [TBC].', [{ value: 'tbc', placeholder: '[TBC]' }]), null);
});

test('finds nothing without values, in an empty text or for a value of white space', () => {
  assert.equal(findPrivateValue('carol', []), null);
  assert.equal(refused('', 'carol'), null);
  assert.equal(refused('a b', '  '), null);
});
