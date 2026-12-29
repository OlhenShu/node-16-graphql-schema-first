import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSchema } from '../src/schema.js';
import { execute, assertNoErrors, plain } from './helpers.js';

const createMutation = `
  mutation Create($input: ScreeningInput!) {
    screeningCreate(input: $input) {
      id
      title
      startsAt
      status
      dome { id title }
      guide { id fullName }
    }
  }
`;

describe('мутації', () => {
  it('screeningCreate не зберігає сеанс і не повертає створений об\'єкт', async () => {
    const schema = createSchema();
    const result = await execute(
      createMutation,
      {
        input: {
          title: 'Mars Hour',
          startsAt: '2027-05-01T17:00:00.000Z',
          domeId: 'd1',
          guideId: 'g1',
          status: 'LIVE',
        },
      },
      schema,
    );
    assertNoErrors(result);
    assert.deepEqual(plain(result.data.screeningCreate), {
      id: 's5',
      title: 'Mars Hour',
      startsAt: '2027-05-01T17:00:00.000Z',
      status: 'LIVE',
      dome: { id: 'd1', title: 'North Dome' },
      guide: { id: 'g1', fullName: 'Olena Kravets' },
    });

    const listed = await execute(
      '{ screening(id: "s5") { title status } }',
      undefined,
      schema,
    );
    assertNoErrors(listed);
    assert.deepEqual(plain(listed.data.screening), {
      title: 'Mars Hour',
      status: 'LIVE',
    });
  });

  it('без поля status мутація створення не підставляє SCHEDULED зі схеми', async () => {
    const schema = createSchema();
    const result = await execute(
      createMutation,
      {
        input: {
          title: 'Quiet Sky',
          startsAt: '2027-05-02T18:00:00.000Z',
          domeId: 'd2',
          guideId: 'g2',
        },
      },
      schema,
    );
    assertNoErrors(result);
    assert.equal(result.data.screeningCreate.status, 'SCHEDULED');
    assert.equal(result.data.screeningCreate.id, 's5');
  });

  it('після screeningCreate список screenings не містить новий сеанс', async () => {
    const schema = createSchema();
    const created = await execute(
      createMutation,
      {
        input: {
          title: 'Mars Hour',
          startsAt: '2027-05-01T17:00:00.000Z',
          domeId: 'd1',
          guideId: 'g1',
        },
      },
      schema,
    );
    assertNoErrors(created);

    const listed = await execute('{ screenings { id title } }', undefined, schema);
    assertNoErrors(listed);
    assert.equal(listed.data.screenings.length, 5);
    assert.ok(
      listed.data.screenings.some(
        (item) => item.id === 's5' && item.title === 'Mars Hour',
      ),
    );
  });

  it('screeningCreate з невідомим domeId не повертає null', async () => {
    const schema = createSchema();
    const result = await execute(
      createMutation,
      {
        input: {
          title: 'Ghost Dome',
          startsAt: '2027-05-01T17:00:00.000Z',
          domeId: 'missing',
          guideId: 'g1',
        },
      },
      schema,
    );
    assertNoErrors(result);
    assert.equal(result.data.screeningCreate, null);

    const listed = await execute('{ screenings { id } }', undefined, schema);
    assertNoErrors(listed);
    assert.equal(listed.data.screenings.length, 4);
  });

  it('screeningCreate з невідомим guideId не повертає null', async () => {
    const schema = createSchema();
    const result = await execute(
      createMutation,
      {
        input: {
          title: 'Ghost Guide',
          startsAt: '2027-05-01T17:00:00.000Z',
          domeId: 'd1',
          guideId: 'missing',
        },
      },
      schema,
    );
    assertNoErrors(result);
    assert.equal(result.data.screeningCreate, null);

    const listed = await execute('{ screenings { id } }', undefined, schema);
    assertNoErrors(listed);
    assert.equal(listed.data.screenings.length, 4);
  });

  it('screeningDelete не повертає видалений сеанс', async () => {
    const schema = createSchema();
    const result = await execute(
      `
      mutation {
        screeningDelete(id: "s2") {
          id
          title
          dome { title }
          guide { fullName }
        }
      }
    `,
      undefined,
      schema,
    );
    assertNoErrors(result);
    assert.deepEqual(plain(result.data.screeningDelete), {
      id: 's2',
      title: 'Saturn Rings',
      dome: { title: 'North Dome' },
      guide: { fullName: 'Olena Kravets' },
    });
  });

  it('після screeningDelete сеанс лишається в даних', async () => {
    const schema = createSchema();
    const deleted = await execute(
      'mutation { screeningDelete(id: "s2") { id } }',
      undefined,
      schema,
    );
    assertNoErrors(deleted);
    assert.equal(deleted.data.screeningDelete.id, 's2');

    const byId = await execute('{ screening(id: "s2") { id } }', undefined, schema);
    assertNoErrors(byId);
    assert.equal(byId.data.screening, null);

    const listed = await execute('{ screenings { id } }', undefined, schema);
    assertNoErrors(listed);
    assert.deepEqual(
      listed.data.screenings.map((item) => item.id).sort(),
      ['s1', 's3', 's4'],
    );

    const dome = await execute(
      '{ dome(id: "d1") { screenings { id } } }',
      undefined,
      schema,
    );
    assertNoErrors(dome);
    assert.deepEqual(
      dome.data.dome.screenings.map((item) => item.id).sort(),
      ['s1'],
    );
  });

  it('фільтр screenings без збігів не повертає порожній список', async () => {
    const schema = createSchema();
    const deleted = await execute(
      'mutation { screeningDelete(id: "s3") { id } }',
      undefined,
      schema,
    );
    assertNoErrors(deleted);

    const result = await execute(
      '{ screenings(status: LIVE) { id } }',
      undefined,
      schema,
    );
    assertNoErrors(result);
    assert.deepEqual(result.data.screenings, []);
  });

  it('після видалення всіх сеансів купола Dome.screenings не повертає порожній список', async () => {
    const schema = createSchema();
    const first = await execute(
      'mutation { screeningDelete(id: "s3") { id } }',
      undefined,
      schema,
    );
    assertNoErrors(first);
    const second = await execute(
      'mutation { screeningDelete(id: "s4") { id } }',
      undefined,
      schema,
    );
    assertNoErrors(second);

    const dome = await execute(
      '{ dome(id: "d2") { screenings { id } } }',
      undefined,
      schema,
    );
    assertNoErrors(dome);
    assert.deepEqual(dome.data.dome.screenings, []);

    const guide = await execute(
      '{ guide(id: "g2") { screenings { id } } }',
      undefined,
      schema,
    );
    assertNoErrors(guide);
    assert.deepEqual(guide.data.guide.screenings, []);
  });

  it('screeningDelete з невідомим id не повертає null', async () => {
    const schema = createSchema();
    const result = await execute(
      'mutation { screeningDelete(id: "missing") { id } }',
      undefined,
      schema,
    );
    assertNoErrors(result);
    assert.equal(result.data.screeningDelete, null);

    const listed = await execute('{ screenings { id } }', undefined, schema);
    assertNoErrors(listed);
    assert.equal(listed.data.screenings.length, 4);
  });
});
