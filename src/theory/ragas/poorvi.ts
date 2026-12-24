import type { Raga } from './schema';

export const POORVI: Raga[] = [
  {
    id: 'puriya-dhanashree', name: 'Puriya Dhanashree', aliases: ['Puriya Dhanashri', 'Pooriya Dhanashree'], thaat: 'Poorvi',
    aroha: "N. r G M P , M d N S'", avaroha: "r' N d P , M G , M r G , r S",
    vadi: 'P', samvadi: 'r', nyas: ['P', 'G', 'N'], emphasis: 'both',
    pakad: ['N. r G M P-', 'M r G- , r S', 'P , M G , M r G-', 'M d N d P-'],
    chalan: ["M d N S'", "N r' N d P-", 'd P M G-', 'G M d P-'],
    ornaments: ['The turn Ma Re Ga, coming down, identifies the raga.'],
    prahar: [4, 5], rasa: ['karuna (pathos)', 'bhakti (devotion)'],
    feeling: 'Serious and glowing, the last light of the day. It longs like Puriya but has Pa to stand on, which gives the sadness poise.',
    confusables: [
      { id: 'shree', name: 'Shree', tell: 'Shree leaps between Re and Pa and rests on Re. Puriya Dhanashree moves by step and rests on Pa and Ga.' },
      { name: 'Poorvi', tell: 'Poorvi adds natural Ma beside Ga. Here there is only tivra Ma.' },
    ],
    bandish: [{ title: 'Payaliya jhankar mori', form: 'khayal' }],
    disputed: ['The second dominant note is given as Re or as Sa.'],
  },
  {
    id: 'shree', name: 'Shree', aliases: ['Shri', 'Sri'], thaat: 'Poorvi',
    aroha: "S r M P N S'", avaroha: "S' N d P , M G r , G r S",
    vadi: 'r', samvadi: 'P', nyas: ['r', 'P', 'S'], weak: ['G', 'd'], emphasis: 'both',
    pakad: ['S r- , r /P-', 'P /r- , G r S', 'M P , M G r-', 'G r- S'],
    chalan: ["r M P N S'", "r' N d P-", 'M P N d P-', 'N. r- S'],
    ornaments: ['Komal Re swings heavily and is sung low.', 'The leap from Re to Pa, and the slide back, is the signature.'],
    prahar: [4], rasa: ['gambhir (gravity)', 'bhakti (devotion)', 'raudra (awe)'],
    feeling: 'Ancient, austere and overwhelming. The wide leap from a trembling Re to Pa sounds like a prayer called across a distance at sunset.',
    confusables: [
      { id: 'puriya-dhanashree', name: 'Puriya Dhanashree', tell: 'If the line steps up through Ga to Pa, it is Puriya Dhanashree. Shree jumps from Re.' },
      { name: 'Gauri', tell: 'Gauri is close to Shree but turns around the low Ni. Shree is known by the leap from Re to Pa.' },
    ],
    bandish: [{ title: 'Hari ke charan kamal', form: 'song by Bhatkhande' }],
    disputed: ['Placed at sunset, or just after it.'],
  },
  {
    id: 'lalit', name: 'Lalit', aliases: ['Lalat', 'Lalith'], thaat: 'Poorvi', outsideThaat: ['m'],
    aroha: "N. r G m , M m G , M d N S'", avaroha: "r' N d , M d M m G , r S",
    vadi: 'm', samvadi: 'S', nyas: ['m', 'G', 'S'], passing: ['D'], emphasis: 'both',
    pakad: ['N. r G m-', 'M m G-', 'd M m- , G', 'M d M m G-'],
    chalan: ["M d N S'", "r' N d- , M d", 'G M G r S', 'm M m , G-'],
    ornaments: ['Natural and tivra Ma are sung side by side, joined by a slide.', 'Pa is never used.'],
    prahar: [8], rasa: ['karuna (pathos)', 'shant (peace)', 'virah (longing)'],
    feeling: 'Night just before it breaks. The two Mas next to each other blur the ground, and the raga hangs between sleep and waking.',
    confusables: [
      { id: 'puriya', name: 'Puriya', tell: 'Neither has Pa. Lalit has the natural Ma as its centre. Puriya has only tivra Ma.' },
      { name: 'Lalit Pancham', tell: 'Lalit Pancham adds Pa and natural Dha. Lalit never touches Pa.' },
    ],
    bandish: [{ title: 'Rain ka sapna', form: 'khayal' }],
    disputed: ['Bhatkhande gives natural Dha and Marwa thaat, and Gwalior and dhrupad singers still sing it that way. Komal Dha, more common today, is followed here.', 'Placed before dawn by most and after sunrise by some.'],
  },
];
