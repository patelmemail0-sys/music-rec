import type { Raga } from './schema';

/** Ragas taken over from Carnatic parent scales that none of the ten thaats covers. */
export const BORROWED: Raga[] = [
  {
    id: 'kirwani', name: 'Kirwani', aliases: ['Kirvani', 'Keeravani'], thaat: null, melakarta: 21,
    aroha: "S R g m P d N S'", avaroha: "S' N d P m g R S",
    vadi: 'P', samvadi: 'S', nyas: ['P', 'S', 'g', 'R'], emphasis: 'both',
    pakad: ["P d N S'", 'N d P-', 'P d P m g- , R S', 'N. S R g-'],
    chalan: ['S R g m P-', 'g m P d P-', 'm g R S N. S', "S' N d P-"],
    prahar: [6, 7], rasa: ['shringar (love)', 'karuna (pathos)'],
    feeling: 'Romantic and melancholy in a way Western ears know at once, since it shares its notes with the harmonic minor scale. Instrumentalists love it.',
    confusables: [
      { id: 'pilu', name: 'Pilu', tell: 'Pilu mixes both forms of Ga, Dha and Ni. Kirwani never leaves its seven notes.' },
    ],
    bandish: [{ title: 'Tore bina mohe chain nahin', form: 'song, as sung by Rashid Khan' }],
    disputed: ['Adopted from Carnatic music. The dominant pair and the hour are conventions that vary, and it has no thaat.'],
  },
  {
    id: 'charukeshi', name: 'Charukeshi', aliases: ['Charukesi'], thaat: null, melakarta: 26,
    aroha: "S R G m P d n S'", avaroha: "S' n d P m G R S",
    vadi: 'P', samvadi: 'S', nyas: ['P', 'S', 'R', 'G'], emphasis: 'both',
    pakad: ['G m P d P-', 'd. n. S R-', 'n d P m G-', 'm G R- , S'],
    chalan: ['S R G m P-', "P d n S'", "S' n d P-", 'R G m G R S'],
    prahar: [2], rasa: ['karuna (pathos)', 'bhakti (devotion)'],
    feeling: 'Bright below and dark above. The lower half is as cheerful as a major scale, then komal Dha and Ni cloud over it, so hope and sorrow sit in one line.',
    confusables: [
      { name: 'Nat Bhairav', tell: 'Nat Bhairav has natural Ni. Charukeshi has komal Ni.' },
      { id: 'khamaj', name: 'Khamaj', tell: 'Only the Dha differs coming down. Komal Dha means Charukeshi.' },
    ],
    bandish: [{ title: 'Laaj rakho tum mori gusaiyan', form: 'khayal by Amir Khan' }],
    disputed: ['Adopted from Carnatic music, so it has no thaat.', 'Some name Ma and Sa as the dominant pair, and Ravi Shankar held that it has none.'],
  },
];
