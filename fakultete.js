
// Seznam izobraževalnih zavodov in njihovih ustanov.
//
// Struktura:
// izobraževalni zavod
//   └── ustanove (razen osnovne šole)
//       └── smeri (razen osnovne šole)
//           └── letniki / razredi
//               └── predmeti
//
// Osnovna šola nima izbire ustanove in smeri.

module.exports = [
  // ==========================================
  // FAKULTETA
  // ==========================================
  {
    ime: 'Fakulteta',
    tip: 'fakulteta',
    imaUstanovo: true,
    imaSmer: true,

    ustanove: [
      {
        ime: 'Fakulteta za elektrotehniko',

        smeri: [
          {
            ime: 'Elektrotehnika (UN)',
            letniki: [
              {
                ime: '1. letnik',
                predmeti: [
                  'Osnove elektrotehnike',
                  'Digitalni sistemi',
                ],
              },
              {
                ime: '2. letnik',
                predmeti: [
                  'Signali in sistemi',
                ],
              },
            ],
          },
          {
            ime: 'Multimedija (UN)',
            letniki: [
              {
                ime: '1. letnik',
                predmeti: ['Obdelava slik'],
              },
              {
                ime: '2. letnik',
                predmeti: ['Digitalna obdelava signalov'],
              },
            ],
          },
        ],
      },

      {
        ime: 'Fakulteta za matematiko in fiziko',

        smeri: [
          {
            ime: 'Matematika (UN)',
            letniki: [
              {
                ime: '1. letnik',
                predmeti: ['Analiza 1', 'Algebra 1'],
              },
              {
                ime: '2. letnik',
                predmeti: ['Verjetnost'],
              },
            ],
          },
          {
            ime: 'Fizika (UN)',
            letniki: [
              {
                ime: '1. letnik',
                predmeti: ['Mehanika'],
              },
              {
                ime: '2. letnik',
                predmeti: [
                  'Termodinamika',
                  'Elektrika in magnetizem',
                ],
              },
            ],
          },
        ],
      },

      {
        ime: 'Fakulteta za računalništvo in informatiko',

        smeri: [
          {
            ime: 'Računalništvo in informatika (UN)',
            letniki: [
              {
                ime: '1. letnik',
                predmeti: [
                  'Programiranje 1',
                  'Osnove baz podatkov',
                ],
              },
              {
                ime: '2. letnik',
                predmeti: [
                  'Programiranje 2',
                  'Algoritmi in podatkovne strukture',
                ],
              },
            ],
          },
          {
            ime: 'Računalništvo in matematika (UN)',
            letniki: [
              {
                ime: '1. letnik',
                predmeti: [
                  'Linearna algebra',
                  'Analiza 1',
                ],
              },
              {
                ime: '2. letnik',
                predmeti: ['Diskretne strukture'],
              },
            ],
          },
        ],
      },
    ],
  },

  // ==========================================
  // VIŠJA STROKOVNA ŠOLA
  // ==========================================
  {
    ime: 'Višja strokovna šola',
    tip: 'visja_strokovna_sola',
    imaUstanovo: true,
    imaSmer: true,

    ustanove: [
      {
        // Zamenjaj s pravim imenom šole.
        ime: 'Primer višje strokovne šole',

        smeri: [
          {
            ime: 'Računalništvo',

            letniki: [
              {
                ime: '1. letnik',
                predmeti: [
                  'Programiranje',
                  'Računalniški sistemi',
                ],
              },
              {
                ime: '2. letnik',
                predmeti: [
                  'Podatkovne baze',
                  'Omrežja',
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // ==========================================
  // SREDNJA ŠOLA
  // ==========================================
  {
    ime: 'Srednja šola',
    tip: 'srednja_sola',
    imaUstanovo: true,
    imaSmer: true,

    ustanove: [
      {
        // Zamenjaj s pravim imenom šole.
        ime: 'Primer srednje šole',

        smeri: [
          {
            ime: 'Gimnazija',

            letniki: [
              {
                ime: '1. letnik',
                predmeti: [
                  'Matematika',
                  'Slovenščina',
                  'Angleščina',
                ],
              },
              {
                ime: '2. letnik',
                predmeti: [
                  'Matematika',
                  'Fizika',
                  'Kemija',
                ],
              },
              {
                ime: '3. letnik',
                predmeti: [
                  'Matematika',
                  'Biologija',
                ],
              },
              {
                ime: '4. letnik',
                predmeti: [
                  'Matematika',
                  'Slovenščina',
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // ==========================================
  // OSNOVNA ŠOLA
  // ==========================================
  {
    ime: 'Osnovna šola',
    tip: 'osnovna_sola',
    imaUstanovo: false,
    imaSmer: false,

    // Pri osnovni šoli se ustanova in smer preskočita.
    // Letniki so neposredno pod izobraževalnim zavodom.

    letniki: [
      {
        ime: '1. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Spoznavanje okolja',
        ],
      },
      {
        ime: '2. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Spoznavanje okolja',
        ],
      },
      {
        ime: '3. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Spoznavanje okolja',
        ],
      },
      {
        ime: '4. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Naravoslovje in tehnika',
        ],
      },
      {
        ime: '5. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Naravoslovje in tehnika',
        ],
      },
      {
        ime: '6. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Naravoslovje',
        ],
      },
      {
        ime: '7. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Fizika',
        ],
      },
      {
        ime: '8. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Kemija',
        ],
      },
      {
        ime: '9. razred',
        predmeti: [
          'Matematika',
          'Slovenščina',
          'Fizika',
        ],
      },
    ],
  },
];
