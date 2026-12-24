import type { Raga } from './schema';

export const MARWA: Raga[] = [
  {
    id: 'marwa', name: 'Marwa', aliases: ['Marva'], thaat: 'Marwa',
    aroha: "S r G M D , N D S'", avaroha: "S' N D M G r S",
    vadi: 'r', samvadi: 'D', nyas: ['r', 'D'], weak: ['S'], emphasis: 'both',
    pakad: ['D. N. r-', 'D M G r-', 'r G M D-', 'G M G r , S'],
    chalan: ['N. r G M D-', "M D N D-", "N r' N D- , M G r", 'D. , N. D. r S'],
    ornaments: ['Sa is held back and touched late. Phrases rest on Re and Dha instead.', 'Pa is never used.'],
    prahar: [4], rasa: ['virah (longing)', 'gambhir (gravity)'],
    feeling: 'Restless sunset. Because it avoids Sa, the ground seems to be missing, and the melody waits between day and night without being able to settle.',
    confusables: [
      { id: 'puriya', name: 'Puriya', tell: 'Same notes. Marwa rests on Re and Dha. Puriya rests on Ga and Ni and stays low.' },
      { name: 'Sohini', tell: 'Same notes. Sohini lives around the upper Sa and is quick and bright.' },
    ],
    bandish: [{ title: 'Piya more anat des', form: 'khayal' }, { title: 'Guru bin gyan', form: 'khayal' }],
    disputed: ['The dominant pair is usually Re and Dha, but some give Dha and Ga.'],
  },
  {
    id: 'puriya', name: 'Puriya', aliases: ['Pooriya'], thaat: 'Marwa',
    aroha: "N. r G M D N r' S'", avaroha: "S' N D M G r S",
    vadi: 'G', samvadi: 'N', nyas: ['G', 'N', 'S'], weak: ['r', 'D'], emphasis: 'purvang',
    pakad: ['N. r G-', 'G , N. r S , N. D. N.-', 'G M D N , N M G-', 'G M D , G M G-'],
    chalan: ['M. D. N. r G-', 'N. D. N. r S', 'G M G r S', "M D N r' N-"],
    ornaments: ['Most of the raga unfolds in the low and middle octaves.', 'Pa is never used.'],
    prahar: [5], rasa: ['gambhir (gravity)', 'virah (longing)'],
    feeling: 'Brooding and deep, just after sunset. It has the unease of Marwa but sinks into it, finding a resting place on Ga in the half dark.',
    confusables: [
      { id: 'marwa', name: 'Marwa', tell: 'Same notes. Puriya settles on Ga and Ni. Marwa refuses to, and stands on Re and Dha.' },
      { id: 'puriya-dhanashree', name: 'Puriya Dhanashree', tell: 'Puriya Dhanashree has Pa and komal Dha. Puriya has no Pa.' },
      { name: 'Sohini', tell: 'Same notes. Sohini sits high around the upper Sa. Puriya sits low.' },
    ],
    bandish: [{ title: 'Main to kar aayi piya sang rangraliya', form: 'khayal' }],
    disputed: ['Placed just after sunset by some and late in the evening by others.'],
  },
];
