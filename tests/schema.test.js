import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  execute,
  assertNoErrors,
  introspectType,
  fieldMap,
  argMap,
} from './helpers.js';

describe('схема SDL', () => {
  it('у схемі немає типу Guide з полями з таблиці', async () => {
    const guide = await introspectType('Guide');
    assert.ok(guide, 'тип Guide відсутній у схемі');
    assert.deepEqual(fieldMap(guide), {
      id: 'ID!',
      fullName: 'String!',
      specialty: 'String',
      domes: '[Dome!]!',
      screenings: '[Screening!]!',
    });
  });

  it('у схемі немає типу Dome з полями з таблиці', async () => {
    const dome = await introspectType('Dome');
    assert.ok(dome, 'тип Dome відсутній у схемі');
    assert.deepEqual(fieldMap(dome), {
      id: 'ID!',
      title: 'String!',
      seats: 'Int!',
      guide: 'Guide',
      screenings: '[Screening!]!',
    });
  });

  it('у схемі немає типу Screening з полями з таблиці', async () => {
    const screening = await introspectType('Screening');
    assert.ok(screening, 'тип Screening відсутній у схемі');
    assert.deepEqual(fieldMap(screening), {
      id: 'ID!',
      title: 'String!',
      startsAt: 'String!',
      status: 'ScreeningStatus!',
      dome: 'Dome',
      guide: 'Guide',
    });
  });

  it('enum ScreeningStatus не містить SCHEDULED, LIVE і ENDED', async () => {
    const status = await introspectType('ScreeningStatus');
    assert.ok(status, 'enum ScreeningStatus відсутній у схемі');
    assert.equal(status.kind, 'ENUM');
    assert.deepEqual(
      status.enumValues.map((value) => value.name).sort(),
      ['ENDED', 'LIVE', 'SCHEDULED'],
    );
  });

  it('input ScreeningInput не має полів з таблиці або значення status за замовчуванням', async () => {
    const input = await introspectType('ScreeningInput');
    assert.ok(input, 'input ScreeningInput відсутній у схемі');
    assert.equal(input.kind, 'INPUT_OBJECT');
    assert.deepEqual(fieldMap(input), {
      title: 'String!',
      startsAt: 'String!',
      domeId: 'ID!',
      guideId: 'ID!',
      status: 'ScreeningStatus',
    });

    const statusField = input.inputFields.find((field) => field.name === 'status');
    assert.equal(
      statusField.defaultValue,
      'SCHEDULED',
      'у SDL для ScreeningInput.status має бути значення за замовчуванням SCHEDULED',
    );
  });

  it('кореневий Query не оголошує операції з таблиці з правильними типами', async () => {
    const query = await introspectType('Query');
    assert.ok(query, 'тип Query відсутній у схемі');
    const fields = fieldMap(query);
    assert.equal(fields.screenings, '[Screening!]!');
    assert.equal(fields.screening, 'Screening');
    assert.equal(fields.guides, '[Guide!]!');
    assert.equal(fields.guide, 'Guide');
    assert.equal(fields.domes, '[Dome!]!');
    assert.equal(fields.dome, 'Dome');
    assert.deepEqual(argMap(query, 'screenings'), { status: 'ScreeningStatus' });
    assert.deepEqual(argMap(query, 'screening'), { id: 'ID!' });
    assert.deepEqual(argMap(query, 'guides'), {});
    assert.deepEqual(argMap(query, 'guide'), { id: 'ID!' });
    assert.deepEqual(argMap(query, 'domes'), {});
    assert.deepEqual(argMap(query, 'dome'), { id: 'ID!' });
  });

  it('кореневий Mutation не оголошує створення і видалення з правильними типами', async () => {
    const mutation = await introspectType('Mutation');
    assert.ok(mutation, 'тип Mutation відсутній у схемі');
    const fields = fieldMap(mutation);
    assert.equal(fields.screeningCreate, 'Screening');
    assert.equal(fields.screeningDelete, 'Screening');
    assert.deepEqual(argMap(mutation, 'screeningCreate'), {
      input: 'ScreeningInput!',
    });
    assert.deepEqual(argMap(mutation, 'screeningDelete'), { id: 'ID!' });
  });

  it('запит screening без обов\'язкового id не відхиляється', async () => {
    const ok = await execute('{ screening(id: "s1") { id } }');
    assertNoErrors(ok);

    const result = await execute('{ screening { id } }');
    assert.ok(result.errors?.length, 'очікувалась помилка валідації через відсутній id');
    assert.equal(result.data ?? null, null);
  });

  it('запит guide без обов\'язкового id не відхиляється', async () => {
    const ok = await execute('{ guide(id: "g1") { id } }');
    assertNoErrors(ok);

    const result = await execute('{ guide { id } }');
    assert.ok(result.errors?.length, 'очікувалась помилка валідації через відсутній id');
    assert.equal(result.data ?? null, null);
  });

  it('запит dome без обов\'язкового id не відхиляється', async () => {
    const ok = await execute('{ dome(id: "d1") { id } }');
    assertNoErrors(ok);

    const result = await execute('{ dome { id } }');
    assert.ok(result.errors?.length, 'очікувалась помилка валідації через відсутній id');
    assert.equal(result.data ?? null, null);
  });

  it('мутація screeningCreate без обов\'язкового input не відхиляється', async () => {
    const ok = await execute(
      `mutation Create($input: ScreeningInput!) {
        screeningCreate(input: $input) { id }
      }`,
      {
        input: {
          title: 'Arg Check',
          startsAt: '2027-05-01T17:00:00.000Z',
          domeId: 'd1',
          guideId: 'g1',
        },
      },
    );
    assertNoErrors(ok);

    const result = await execute('mutation { screeningCreate { id } }');
    assert.ok(result.errors?.length, 'очікувалась помилка валідації через відсутній input');
    assert.equal(result.data ?? null, null);
  });

  it('мутація screeningDelete без обов\'язкового id не відхиляється', async () => {
    const ok = await execute('mutation { screeningDelete(id: "s1") { id } }');
    assertNoErrors(ok);

    const result = await execute('mutation { screeningDelete { id } }');
    assert.ok(result.errors?.length, 'очікувалась помилка валідації через відсутній id');
    assert.equal(result.data ?? null, null);
  });

  it('фільтр screenings приймає значення, якого немає в enum ScreeningStatus', async () => {
    const ok = await execute('{ screenings(status: LIVE) { id } }');
    assertNoErrors(ok);

    const result = await execute('{ screenings(status: UNKNOWN) { id } }');
    assert.ok(result.errors?.length, 'очікувалась помилка валідації через неправильний enum');
    assert.equal(result.data ?? null, null);
  });
});
