function cloneScreening(screening) {
  return {
    ...screening,
    startsAt: new Date(screening.startsAt),
  };
}

export function createData() {
  return {
    guides: [
      { id: 'g1', name: 'Olena Kravets', specialty: 'planets' },
      { id: 'g2', name: 'Taras Melnyk', specialty: 'stars' },
    ],
    domes: [
      { id: 'd1', title: 'North Dome', seats: 80, guideId: 'g1' },
      { id: 'd2', title: 'South Dome', seats: 40, guideId: 'g2' },
    ],
    screenings: [
      {
        id: 's1',
        title: 'Jupiter at Dusk',
        startsAt: new Date('2027-04-12T18:30:00.000Z'),
        status: 'SCHEDULED',
        domeId: 'd1',
        guideId: 'g1',
      },
      {
        id: 's2',
        title: 'Saturn Rings',
        startsAt: new Date('2027-04-13T19:00:00.000Z'),
        status: 'SCHEDULED',
        domeId: 'd1',
        guideId: 'g1',
      },
      {
        id: 's3',
        title: 'Deep Sky Live',
        startsAt: new Date('2027-04-12T21:00:00.000Z'),
        status: 'LIVE',
        domeId: 'd2',
        guideId: 'g2',
      },
      {
        id: 's4',
        title: 'Meteor Shower Recap',
        startsAt: new Date('2027-04-10T20:00:00.000Z'),
        status: 'ENDED',
        domeId: 'd2',
        guideId: 'g2',
      },
    ].map(cloneScreening),
    nextScreeningNumber: 5,
  };
}
