import type { Raga } from './schema';

export const TODI: Raga[] = [
  {
    id: 'miyan-ki-todi', name: 'Miyan ki Todi', aliases: ['Todi', 'Mian ki Todi', 'Shuddha Todi'], thaat: 'Todi',
    aroha: "S r g , M d , N S'", avaroha: "S' N d P , M g , r S",
    vadi: 'd', samvadi: 'g', nyas: ['g', 'd', 'r', 'P'], emphasis: 'both',
    pakad: ['r /g- , r g r S', 'd. N. S r g-', 'M d , N d P-', 'M g- , r g r S'],
    chalan: ['S r g M-', "g M d N S'", "S' N d- P", 'P M d , M g-'],
    ornaments: ['Komal Re, Ga and Dha are sung very low, and Ga swings toward Re.', 'Pa is left out going up and approached with care coming down.'],
    prahar: [2], rasa: ['karuna (pathos)', 'bhakti (devotion)'],
    feeling: 'Intense, sorrowful and searching. The low Re and Ga sit close together like a held breath, and the arrival on Pa comes as relief.',
    confusables: [
      { name: 'Gujari Todi', tell: 'Gujari Todi has no Pa at all. If you hear Pa, even briefly, it is Miyan ki Todi.' },
      { id: 'multani', name: 'Multani', tell: 'Same notes. Multani leaps from Sa over Re to Ga going up and stands firmly on Pa. Todi dwells on Re and Ga.' },
      { id: 'bilaskhani-todi', name: 'Bilaskhani Todi', tell: 'Bilaskhani Todi has natural Ma and komal Ni.' },
    ],
    bandish: [{ title: 'Langar kankariya ji na maro', form: 'khayal, Teental' }],
    disputed: ['Pa is usually skipped going up, but some lineages rest on it in both directions.'],
  },
  {
    id: 'multani', name: 'Multani', thaat: 'Todi',
    aroha: "N. S g M P N S'", avaroha: "S' N d P , M g , M g r S",
    vadi: 'P', samvadi: 'S', nyas: ['P', 'S', 'N', 'g'], weak: ['r', 'd'], emphasis: 'both',
    pakad: ['N. S , M g- , P-', 'g M P-', 'P , M g , M g r S'],
    chalan: ["M P N S'", 'N d P-', 'N. S g M P-', "P N S' , N d P"],
    ornaments: ['Komal Ga is taken from tivra Ma with a slide.', 'Re and Dha are used only coming down and pass quickly.'],
    prahar: [4], rasa: ['shringar (love)', 'karuna (pathos)'],
    feeling: 'Taut and glowing, late in a hot afternoon. The jump from Sa to Ga and the firm Pa give it a strength that Todi does not look for.',
    confusables: [
      { id: 'miyan-ki-todi', name: 'Miyan ki Todi', tell: 'Same notes. If Re is held or used going up, it is Todi. Multani skips it.' },
      { id: 'madhuvanti', name: 'Madhuvanti', tell: 'Madhuvanti follows the same path with natural Re and Dha, which makes it sweeter.' },
    ],
    bandish: [{ title: 'Gokul gaon ka chhora', form: 'khayal' }],
    disputed: ['Placed early in the afternoon by some and late by others.'],
  },
  {
    id: 'madhuvanti', name: 'Madhuvanti', aliases: ['Madhuvanthi'], thaat: 'Todi', outsideThaat: ['R', 'D'],
    aroha: "N. S g M P N S'", avaroha: "S' N D P M g R S",
    vadi: 'P', samvadi: 'S', nyas: ['P', 'g', 'N', 'S'], weak: ['R', 'D'], emphasis: 'both',
    pakad: ['N. S g M P-', 'P , M g- , R S', 'g M P D P-'],
    chalan: ["M P N S'", 'N D P-', "g M P N-", 'D P M g-'],
    ornaments: ['Komal Ga is taken from tivra Ma.'],
    prahar: [4], rasa: ['shringar (love)'],
    feeling: 'Honeyed and romantic, as the name suggests. The komal Ga against a tivra Ma gives it a gentle ache under the sweetness.',
    confusables: [
      { id: 'multani', name: 'Multani', tell: 'Same path up. Coming down, natural Dha and Re mean Madhuvanti. Komal ones mean Multani.' },
      { id: 'patdeep', name: 'Patdeep', tell: 'Patdeep has natural Ma. Madhuvanti has tivra Ma.' },
      { id: 'madhukauns', name: 'Madhukauns', tell: 'Same way up as far as Pa. Madhukauns has komal Ni and leaves out Re and Dha. Madhuvanti has natural Ni and comes down through both.' },
    ],
    bandish: [{ title: 'Kahe maan karo sakhi ri ab', form: 'khayal' }],
    disputed: ['Ma is named as the dominant note in some older performances.', 'A modern raga. The Todi label is a convention, since the scale fits none of the ten thaats.'],
  },
];
