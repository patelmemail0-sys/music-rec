import type { Raga } from './schema';

export const ASAVARI: Raga[] = [
  {
    id: 'jaunpuri', name: 'Jaunpuri', thaat: 'Asavari',
    aroha: "S R m P d n S'", avaroha: "S' n d P , m g , R S",
    vadi: 'd', samvadi: 'g', nyas: ['P', 'd', 'g', 'S'], emphasis: 'uttarang',
    pakad: ['m P n d P-', 'm P d , m P g-', 'P g- , R m P-'],
    chalan: ['R m P d-', "m P d n S'", "S' n d P-", 'm P g R S'],
    ornaments: ['Komal Ga is reached from Pa, usually by a slide, and left out going up.'],
    prahar: [2], rasa: ['karuna (pathos)', 'bhakti (devotion)'],
    feeling: 'Earnest and tender, for the late morning. It pleads without collapsing: the climb through Re, Ma and Pa is firm even when the descent is sad.',
    confusables: [
      { id: 'darbari', name: 'Darbari Kanada', tell: 'Darbari is slow and low, and its Ga and Dha swing. Jaunpuri is brisker and sits higher, without that slow, wide swing.' },
      { name: 'Asavari', tell: 'Asavari leaves komal Ni out of the ascent and jumps from Dha to Sa. Jaunpuri goes up through it.' },
    ],
    bandish: [{ title: 'Payal ki jhankar bairaniya', form: 'khayal, Teental' }],
    disputed: ['Some musicians treat it as the same raga as the Asavari that uses natural Re.'],
  },
  {
    id: 'darbari', name: 'Darbari Kanada', aliases: ['Darbari', 'Durbari'], thaat: 'Asavari',
    aroha: "n. S R g~ , R S , m P , d~ n S'", avaroha: "S' d~ n P , m P , g~ m R S",
    vadi: 'R', samvadi: 'P', nyas: ['R', 'S', 'P'], emphasis: 'purvang',
    pakad: ['g~- m R- S', 'd.~- n. S', 'S R g~- m R S', 'd.~- n. P.-'],
    chalan: ['n. S R- S', 'm P d~- n P', 'm. P. d.~- n. S', 'n P , m P g~- m R S'],
    ornaments: ['Komal Ga and komal Dha are sung lower than usual and swing slowly.', 'Neither is used in a straight line: Ga returns through Ma, Dha returns through Ni.'],
    prahar: [7], rasa: ['gambhir (gravity)', 'shant (peace)'],
    feeling: 'Majestic and grave, made for the hours after midnight. It moves slowly at the bottom of the voice, and the swinging Ga and Dha seem to carry great weight.',
    confusables: [
      { name: 'Adana', tell: 'Adana has nearly the same notes but lives in the upper octave and moves fast, without the slow swing.' },
      { id: 'jaunpuri', name: 'Jaunpuri', tell: 'Jaunpuri sits higher and moves faster, without the slow, wide swing on Ga and Dha.' },
      { id: 'miyan-malhar', name: 'Miyan Malhar', tell: 'Miyan Malhar has natural Dha and both forms of Ni.' },
    ],
    bandish: [{ title: 'Kin bairan kaan bhare', form: 'khayal' }, { title: 'Mubarak baadiyan', form: 'wedding song' }],
    disputed: ['Placed before midnight by some and after it by others.'],
  },
];
