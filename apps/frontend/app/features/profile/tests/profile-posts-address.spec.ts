import { describe, expect, test } from 'vitest';
import {
  readProfilePostsAddress,
  withProfilePostsAddress,
  type ProfilePostsAddress,
} from '../profile-posts-address';

function readAddress(search: string): ProfilePostsAddress {
  return readProfilePostsAddress(new URLSearchParams(search));
}

describe('readProfilePostsAddress', () => {
  test('reads every filter', () => {
    const address = readAddress(
      'tab=posts&tag=Testing&book=OL17618370W&area=frontend&visibility=followers&type=original'
    );

    expect(address).toEqual({
      tagNames: ['Testing'],
      bookKey: 'OL17618370W',
      area: 'frontend',
      visibility: 'followers',
      type: 'original',
    });
  });

  test('leaves out a visibility and a type that posts have none of', () => {
    expect(readAddress('visibility=friends&type=quote')).toMatchObject({
      visibility: undefined,
      type: undefined,
    });
  });
});

describe('withProfilePostsAddress', () => {
  test('replaces the filters and keeps the tab', () => {
    const params = new URLSearchParams('tab=posts&tag=Java&area=mobile&type=repost');
    const address: ProfilePostsAddress = {
      ...readAddress(''),
      tagNames: ['Testing'],
      visibility: 'private',
    };

    expect(withProfilePostsAddress(params, address).toString()).toBe(
      'tab=posts&tag=Testing&visibility=private'
    );
  });
});
