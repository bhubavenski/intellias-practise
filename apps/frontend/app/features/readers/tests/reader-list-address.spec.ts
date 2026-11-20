import { describe, expect, test } from 'vitest';
import {
  readReaderListAddress,
  toSearchParams,
  type ReaderListAddress,
} from '../reader-list-address';

function readAddress(search: string): ReaderListAddress {
  return readReaderListAddress(new URLSearchParams(search));
}

describe('readReaderListAddress', () => {
  test('reads the query, the interests and the authors', () => {
    const address = readAddress('query=mar&tag=Testing&tag=Java&author=OL239963A');

    expect(address).toEqual({
      query: 'mar',
      tagNames: ['Testing', 'Java'],
      authorKeys: ['OL239963A'],
    });
  });

  test("leaves out a book's key and a repeated key as an author", () => {
    const address = readAddress('author=OL17618370W&author=OL239963A&author=OL239963A');

    expect(address.authorKeys).toEqual(['OL239963A']);
  });

  test('keeps one of the interests that differ only in case and spaces, and drops empty ones', () => {
    const address = readAddress('tag=Clean+code&tag=clean++CODE&tag=+&tag=Java');

    expect(address.tagNames).toEqual(['Clean code', 'Java']);
  });
});

describe('toSearchParams', () => {
  test('writes back the address that it was read from', () => {
    const search = 'query=mar&tag=Testing&tag=Java&author=OL239963A';

    expect(toSearchParams(readAddress(search)).toString()).toBe(search);
  });
});
