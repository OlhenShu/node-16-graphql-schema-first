import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execute, assertNoErrors, plain } from './helpers.js';

function idsOf(items) {
  return items.map((item) => item.id).sort();
}

describe('запити', () => {
  it('screenings без фільтра не повертає всі початкові сеанси', async () => {
    const result = await execute('{ screenings { id title status } }');
    assertNoErrors(result);
    assert.equal(result.data.screenings.length, 4);
    assert.deepEqual(idsOf(result.data.screenings), ['s1', 's2', 's3', 's4']);
  });

  it('фільтр screenings(status: LIVE) не залишає лише сеанс Deep Sky Live', async () => {
    const result = await execute(`
      { screenings(status: LIVE) { id title status } }
    `);
    assertNoErrors(result);
    assert.deepEqual(plain(result.data.screenings), [
      { id: 's3', title: 'Deep Sky Live', status: 'LIVE' },
    ]);
  });

  it('фільтр screenings(status: ENDED) повертає сеанси з іншим статусом', async () => {
    const result = await execute('{ screenings(status: ENDED) { id status } }');
    assertNoErrors(result);
    assert.deepEqual(idsOf(result.data.screenings), ['s4']);
    assert.ok(result.data.screenings.every((item) => item.status === 'ENDED'));
  });

  it('screening(id) не повертає сеанс Jupiter at Dusk', async () => {
    const result = await execute(`
      { screening(id: "s1") { id title status } }
    `);
    assertNoErrors(result);
    assert.deepEqual(plain(result.data.screening), {
      id: 's1',
      title: 'Jupiter at Dusk',
      status: 'SCHEDULED',
    });
  });

  it('screening з невідомим id не повертає null', async () => {
    const result = await execute('{ screening(id: "missing") { id title } }');
    assertNoErrors(result);
    assert.equal(result.data.screening, null);
  });

  it('guide з невідомим id не повертає null', async () => {
    const result = await execute('{ guide(id: "missing") { id fullName } }');
    assertNoErrors(result);
    assert.equal(result.data.guide, null);
  });

  it('dome з невідомим id не повертає null', async () => {
    const result = await execute('{ dome(id: "missing") { id title } }');
    assertNoErrors(result);
    assert.equal(result.data.dome, null);
  });

  it('поле Guide.fullName не читає властивість name з даних', async () => {
    const result = await execute('{ guide(id: "g1") { id fullName specialty } }');
    assertNoErrors(result);
    assert.deepEqual(plain(result.data.guide), {
      id: 'g1',
      fullName: 'Olena Kravets',
      specialty: 'planets',
    });
  });

  it('поле Screening.startsAt повертає дату не в ISO-форматі', async () => {
    const result = await execute('{ screening(id: "s1") { startsAt } }');
    assertNoErrors(result);
    assert.equal(result.data.screening.startsAt, '2027-04-12T18:30:00.000Z');
  });

  it('зв\'язок Screening.dome не знаходить купол сеанса', async () => {
    const result = await execute(`
      { screening(id: "s1") { dome { id title seats } } }
    `);
    assertNoErrors(result);
    assert.deepEqual(plain(result.data.screening.dome), {
      id: 'd1',
      title: 'North Dome',
      seats: 80,
    });
  });

  it('зв\'язок Dome.guide не знаходить гіда купола', async () => {
    const result = await execute('{ dome(id: "d1") { guide { id fullName } } }');
    assertNoErrors(result);
    assert.deepEqual(plain(result.data.dome.guide), {
      id: 'g1',
      fullName: 'Olena Kravets',
    });
  });

  it('зворотний зв\'язок Guide.domes не повертає куполи гіда', async () => {
    const result = await execute('{ guide(id: "g1") { domes { id title } } }');
    assertNoErrors(result);
    assert.deepEqual(idsOf(result.data.guide.domes), ['d1']);
    assert.equal(result.data.guide.domes[0].title, 'North Dome');
  });

  it('вкладений запит на 4 рівні не проходить від сеанса до куполів гіда', async () => {
    const result = await execute(`
      {
        screening(id: "s1") {
          title
          dome {
            title
            guide {
              fullName
              screenings {
                title
                dome { title }
              }
            }
          }
        }
      }
    `);
    assertNoErrors(result);

    const screening = result.data.screening;
    assert.equal(screening.title, 'Jupiter at Dusk');
    assert.equal(screening.dome.title, 'North Dome');
    assert.equal(screening.dome.guide.fullName, 'Olena Kravets');

    const nested = screening.dome.guide.screenings
      .map((item) => `${item.title} @ ${item.dome.title}`)
      .sort();
    assert.deepEqual(nested, [
      'Jupiter at Dusk @ North Dome',
      'Saturn Rings @ North Dome',
    ]);
  });

  it('вкладений запит Guide.domes.screenings.guide не збирає зворотний зв\'язок', async () => {
    const result = await execute(`
      {
        guide(id: "g2") {
          fullName
          domes {
            title
            screenings {
              id
              guide { fullName }
            }
          }
        }
      }
    `);
    assertNoErrors(result);
    assert.equal(result.data.guide.fullName, 'Taras Melnyk');
    assert.equal(result.data.guide.domes.length, 1);
    assert.equal(result.data.guide.domes[0].title, 'South Dome');
    assert.deepEqual(idsOf(result.data.guide.domes[0].screenings), ['s3', 's4']);
    assert.ok(
      result.data.guide.domes[0].screenings.every(
        (item) => item.guide.fullName === 'Taras Melnyk',
      ),
    );
  });

  it('списки guides і domes не повертають початкові записи', async () => {
    const result = await execute(`
      {
        guides { id fullName }
        domes { id title }
      }
    `);
    assertNoErrors(result);
    assert.deepEqual(
      result.data.guides
        .map((guide) => `${guide.id}:${guide.fullName}`)
        .sort(),
      ['g1:Olena Kravets', 'g2:Taras Melnyk'],
    );
    assert.deepEqual(
      result.data.domes.map((dome) => `${dome.id}:${dome.title}`).sort(),
      ['d1:North Dome', 'd2:South Dome'],
    );
  });
});
