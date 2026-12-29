import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  execute,
  assertNoErrors,
  introspectType,
  fieldMap,
  argMap,
  plain,
} from '../helpers.js';

describe('додатково: union SearchHit', () => {
  it('у схемі немає union SearchHit з типами Guide, Dome і Screening', async () => {
    const result = await execute(`
      {
        __type(name: "SearchHit") {
          kind
          possibleTypes { name }
        }
      }
    `);
    assertNoErrors(result);
    assert.ok(result.data.__type, 'union SearchHit відсутній у схемі');
    assert.equal(result.data.__type.kind, 'UNION');
    assert.deepEqual(
      result.data.__type.possibleTypes.map((type) => type.name).sort(),
      ['Dome', 'Guide', 'Screening'],
    );
  });

  it('запит search відсутній або має неправильний тип результату', async () => {
    const query = await introspectType('Query');
    const fields = fieldMap(query);
    assert.equal(fields.search, '[SearchHit!]!', 'поле search відсутнє або має інший тип');
    assert.deepEqual(argMap(query, 'search'), { term: 'String!' });
  });

  it('search не знаходить куполи за фрагментом назви без урахування регістру', async () => {
    const result = await execute(`
      {
        search(term: "dome") {
          __typename
          ... on Dome { id title }
        }
      }
    `);
    assertNoErrors(result);
    const hits = result.data.search
      .map((item) => `${item.__typename}:${item.id}:${item.title}`)
      .sort();
    assert.deepEqual(hits, [
      'Dome:d1:North Dome',
      'Dome:d2:South Dome',
    ]);
  });

  it('search не знаходить гіда і сеанс за фрагментом назви', async () => {
    const result = await execute(`
      {
        search(term: "Saturn") {
          __typename
          ... on Screening { id title }
          ... on Guide { id fullName }
          ... on Dome { id title }
        }
      }
    `);
    assertNoErrors(result);
    assert.equal(result.data.search.length, 1);
    assert.deepEqual(plain(result.data.search[0]), {
      __typename: 'Screening',
      id: 's2',
      title: 'Saturn Rings',
    });
  });

  it('search без збігів не повертає порожній список', async () => {
    const result = await execute('{ search(term: "xyz-no-match") { __typename } }');
    assertNoErrors(result);
    assert.deepEqual(result.data.search, []);
  });

  it('__resolveType не розрізняє Guide, Dome і Screening', async () => {
    const result = await execute(`
      {
        search(term: "e") {
          __typename
        }
      }
    `);
    assertNoErrors(result);
    const kinds = new Set(result.data.search.map((item) => item.__typename));
    assert.ok(kinds.has('Guide'), 'серед результатів немає гіда');
    assert.ok(kinds.has('Dome'), 'серед результатів немає купола');
    assert.ok(kinds.has('Screening'), 'серед результатів немає сеанса');
  });
});
