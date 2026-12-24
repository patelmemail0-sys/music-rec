import type { Raga } from './schema';

export const BHAIRAV: Raga[] = [
  {
    id: 'bhairav', name: 'Bhairav', aliases: ['Bhairon'], thaat: 'Bhairav',
    aroha: "S r G m P d N S'", avaroha: "S' N d P m G r S",
    vadi: 'd', samvadi: 'r', nyas: ['r', 'd', 'P', 'm', 'S'], passing: ['n'], emphasis: 'both',
    pakad: ['G m d~- P', 'G m r~- S', 'm P d~- , P m G m r~- S'],
    chalan: ['S r G m-', "G m d N S'", "S' N d~- P", 'P m G m P'],
    ornaments: ['Komal Re and komal Dha swing slowly, each leaning on the note above.'],
    prahar: [1], rasa: ['bhakti (devotion)', 'gambhir (gravity)', 'shant (peace)'],
    feeling: 'Solemn and awake, the sound of first light and temple bells. The swinging Re and Dha are austere rather than sad, and it is often the first raga of the day.',
    confusables: [
      { name: 'Kalingada', tell: 'Same notes. Kalingada is light and quick and rests on Ga and Pa, without the slow swing on Re and Dha.' },
      { id: 'ahir-bhairav', name: 'Ahir Bhairav', tell: 'Ahir Bhairav keeps the lower half but has natural Dha and komal Ni above.' },
      { name: 'Ramkali', tell: 'Ramkali adds tivra Ma and komal Ni in a turn around Pa.' },
    ],
    bandish: [{ title: 'Jago mohan pyare', form: 'khayal' }],
  },
  {
    id: 'ahir-bhairav', name: 'Ahir Bhairav', aliases: ['Aahir Bhairav'], thaat: 'Bhairav', outsideThaat: ['D', 'n'],
    aroha: "S r G m P D n S'", avaroha: "S' n D P m G r S",
    vadi: 'm', samvadi: 'S', nyas: ['m', 'S', 'r', 'P', 'D'], emphasis: 'both',
    pakad: ['D. n. r- S', 'G m r- S', 'm P D n D P , m-'],
    chalan: ['S r G m-', "G m P D n S'", 'n D P m G-', 'P m G m r S'],
    ornaments: ['Komal Re carries a light Bhairav swing.'],
    prahar: [1], rasa: ['bhakti (devotion)', 'karuna (pathos)'],
    feeling: 'Devotional and warm, a softer dawn than Bhairav. The lower half prays and the upper half comforts.',
    confusables: [
      { id: 'bhairav', name: 'Bhairav', tell: 'Listen above Pa. Natural Dha with komal Ni means Ahir Bhairav. Komal Dha with natural Ni means Bhairav.' },
      { name: 'Nat Bhairav', tell: 'Nat Bhairav has natural Re below and komal Dha above, the reverse arrangement.' },
    ],
    bandish: [{ title: 'Albela sajan aayo re', form: 'khayal' }],
    disputed: ['Some name Re and Dha as the dominant pair.'],
  },
  {
    id: 'bairagi', name: 'Bairagi', aliases: ['Bairagi Bhairav'], thaat: 'Bhairav', outsideThaat: ['n'],
    aroha: "S r m P n S'", avaroha: "S' n P m r S",
    vadi: 'm', samvadi: 'S', nyas: ['m', 'P', 'S', 'r'], emphasis: 'both',
    pakad: ['n. S r m-', 'P m r- S', 'r m P n P-'],
    chalan: ["m P n S'", "S' n P m-", 'r m r S , n. S', 'm P m r S'],
    prahar: [1], rasa: ['bhakti (devotion)', 'karuna (pathos)', 'shant (peace)'],
    feeling: 'Detached and contemplative, as its name (renunciate) suggests. Five notes and wide gaps give it an austere calm at daybreak.',
    confusables: [
      { id: 'bhairav', name: 'Bhairav', tell: 'Bairagi has neither Ga nor Dha. Bhairav has both.' },
      { name: 'Gunkali', tell: 'Gunkali has komal Dha where Bairagi has komal Ni.' },
    ],
    bandish: [{ title: 'Sumirat nis din tumharo naam', form: 'khayal' }],
    disputed: ['A modern raga, introduced by Ravi Shankar in the 1940s. The thaat is a convention, since the scale fits none of the ten.'],
  },
];
