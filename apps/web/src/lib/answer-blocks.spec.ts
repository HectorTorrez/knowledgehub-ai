import { describe, expect, it } from 'vitest';
import { splitAnswerBlocks } from './answer-blocks';

describe('splitAnswerBlocks', () => {
  it('keeps prose without tables as a single block', () => {
    expect(splitAnswerBlocks('One line [1].\n\nAnother.')).toEqual([
      { kind: 'text', text: 'One line [1].\n\nAnother.' },
    ]);
  });

  it('extracts a markdown table between prose', () => {
    const text = [
      'Intro [1].',
      '',
      '| Vendor | Notice |',
      '| --- | :---: |',
      '| Northwind | 29 days [2] |',
      '| 王秀英 | 1 day |',
      '',
      'Outro.',
    ].join('\n');

    expect(splitAnswerBlocks(text)).toEqual([
      { kind: 'text', text: 'Intro [1].' },
      {
        kind: 'table',
        header: ['Vendor', 'Notice'],
        rows: [
          ['Northwind', '29 days [2]'],
          ['王秀英', '1 day'],
        ],
      },
      { kind: 'text', text: 'Outro.' },
    ]);
  });

  it('leaves a header row without a divider as prose, as while streaming', () => {
    expect(splitAnswerBlocks('| Vendor | Notice |\n| --')).toEqual([
      { kind: 'text', text: '| Vendor | Notice |\n| --' },
    ]);
  });
});
