// Positions in percent of the source image. Players can read the same leads without zoom.
const DETAILS = {
  i1: [
    [
      16,
      38,
      'Station domes',
      'Compare the curved buildings with the station map. A match helps narrow down the place.',
    ],
    [
      80,
      28,
      'Red pennant',
      'Look for this flag in the other shots. The sequence gives a clue about when the shutter clicked.',
    ],
  ],
  i2: [
    [
      45,
      28,
      'Sky whale',
      'A strange sight could be a projection, an edit or a generated scene. Trace the earliest version.',
    ],
    [
      82,
      69,
      'Street lights',
      'Even a convincing street can be invented. Try to find a creation record.',
    ],
  ],
  i3: [
    [36, 18, 'Western moon', 'The older camera shot has a moon in this part of the sky.'],
    [
      59,
      19,
      'Eastern moon',
      'The second moon is missing from the archive shot. Compare the rocks below before deciding how the scenes are related.',
    ],
  ],
  i4: [
    [
      70,
      37,
      'Bridge rails',
      'The city map places this red bridge over the square. This checks a place, not a date.',
    ],
    [22, 22, 'Blossoms', 'These trees bloom each spring. Look for a record that narrows the year.'],
  ],
  i5: [
    [
      50,
      32,
      'Halo',
      'A light, a lens reflection or an effect could make a ring. Can anyone identify this exact event?',
    ],
    [84, 50, 'Tree line', 'The crop contains no signs or unique landmarks. Seek a wider angle.'],
  ],
  fi: [
    [
      29,
      54,
      'Stage roof',
      'The roof stays up during setup and the show. Empty seats could fit more than one time.',
    ],
    [
      79,
      48,
      'Twin towers',
      'The bridge also appears in the film. A shared location does not mean a shared date.',
    ],
  ],
};
const MARKS = {
  v1: ['Car 07 crosses the skyline. Check the chime against station records.'],
  v2: ['The windmill and falls create a useful frame for a reverse search.'],
  v3: [
    'Home 2, away 1. The clock has reached zero.',
    'Home 8, away 1. The clock is still at zero. Compare the original.',
  ],
  v4: ['The red beacon can identify a building. Look for a date as well.'],
  v5: [
    'Three lights are visible. No coastline appears.',
    'The lights repeat. Does any landmark place them in this bay?',
  ],
  fv: ['REHEARSAL is visible. Check the word against the full control feed.'],
};
const MISMATCH = [
  [
    'Check both the camera origin and the caption.',
    'An unusual detail alone cannot establish AI creation.',
    'Look for a documented change to an existing photograph.',
    'A wrong caption needs a real picture and a conflicting description.',
  ],
  [
    'A familiar sound alone cannot verify who spoke and when.',
    'A false message alone cannot establish cloning.',
    'To show an edit, locate a change in the recording itself.',
    'Check whether unchanged speech was reused for a new situation.',
  ],
  [
    'Check the file and its caption against the original sequence.',
    'Look for evidence of how the whole clip was created.',
    'Look for differences from a recorded original.',
    'Check whether the footage matches its time and place.',
  ],
  [
    'The exact headline needs independent support.',
    'Check whether the central claim is contradicted or just missing a detail.',
    'Look for a real detail whose limits were left out.',
    'First establish whether this was true at an earlier time.',
  ],
  [
    'Check what the order actually closes.',
    'Check the latest gate report.',
    'There is no announcement of a new venue.',
    'The cancellation claim concerns today.',
  ],
];
