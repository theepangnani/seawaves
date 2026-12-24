import { expect, test } from 'vitest';
import { csvRow } from '@/lib/csv';

test.each([
  ['=1+1'], ['+14165550199'], ['-2+3'], ['@SUM(A1)'], ['\t=1+1'], ['\r=1+1'], ['\n=1+1'], ['  =1+1'], ['＝1+1'],
])('a cell that a spreadsheet could run is made plain text: %j', (cell) => {
  expect(csvRow([cell])).toBe(`"'${cell}"\r\n`);
});

test('quotes are doubled after the formula escape, so a cell cannot break out', () => {
  expect(csvRow(['=HYPERLINK("https://example.test","x")'])).toBe(`"'=HYPERLINK(""https://example.test"",""x"")"\r\n`);
  expect(csvRow(['a",=1+1,"b'])).toBe('"a"",=1+1,""b"\r\n');
});

test('ordinary values are unchanged, and commas and line breaks stay inside their cell', () => {
  expect(csvRow(["O'Neil-Smith", '416-555-0199', '2019-02-13', 'a, b\nc', 7, null, undefined, '']))
    .toBe(`"O'Neil-Smith","416-555-0199","2019-02-13","a, b\nc","7","","",""\r\n`);
});
