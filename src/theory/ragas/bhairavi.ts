import type { Raga } from './schema';

export const BHAIRAVI: Raga[] = [
  {
    id: 'bhairavi', name: 'Bhairavi', aliases: ['Bhairabi'], thaat: 'Bhairavi',
    aroha: "S r g m P d n S'", avaroha: "S' n d P m g r S",
    vadi: 'm', samvadi: 'S', nyas: ['S', 'g', 'm', 'P', 'd'], passing: ['R', 'G', 'M', 'D', 'N'], emphasis: 'both',
    pakad: ['m g , S r S', 'd. n. S r g-', 'g m d P-', 'g m g r S'],
    chalan: ['S g m P-', 'P d n d P-', "g m d n S'", 'P m g m r S'],
    ornaments: ['Natural Re is a common guest going up, and skilled singers visit all twelve notes.'],
    prahar: [1, 2], rasa: ['bhakti (devotion)', 'karuna (pathos)', 'shringar (love)'],
    feeling: 'Tender, devotional and full of farewell. Every movable note is lowered, so everything leans gently downward. By custom it closes a concert, whatever the hour.',
    confusables: [
      { id: 'bilaskhani-todi', name: 'Bilaskhani Todi', tell: 'Same notes. Bilaskhani Todi avoids Ma and Ni going up and leans heavily on Ga and Re with slides. Bhairavi walks freely.' },
      { id: 'malkauns', name: 'Malkauns', tell: 'Malkauns has no Re and no Pa.' },
      { name: 'Sindhu Bhairavi', tell: 'Sindhu Bhairavi uses natural Re as a full member of the scale. In Bhairavi it only visits.' },
    ],
    bandish: [{ title: 'Babul mora naihar chhooto hi jaye', form: 'thumri' }],
    disputed: ['The dominant pair is given as Ma and Sa or as Pa and Sa.'],
  },
  {
    id: 'malkauns', name: 'Malkauns', aliases: ['Malkosh', 'Malkaus'], thaat: 'Bhairavi',
    aroha: "S g m d n S'", avaroha: "S' n d m , g m g S",
    vadi: 'm', samvadi: 'S', nyas: ['m', 'S', 'g', 'd'], emphasis: 'both',
    pakad: ['d. n. S m-', 'g m g S-', 'm d n d m-', 'm g , m g S'],
    chalan: ['n. S g m-', "g m d n S'", "S' n d- m", 'd m g m g- S'],
    ornaments: ['Komal Ga, Dha and Ni are joined to their neighbours by slow slides.'],
    prahar: [7], rasa: ['gambhir (gravity)', 'veer (heroism)'],
    feeling: 'Hypnotic and powerful, a raga of deep night. The heavy return to Ma steadies it like a slow heartbeat. Tradition gives it a supernatural side.',
    confusables: [
      { name: 'Chandrakauns', tell: 'Chandrakauns raises Ni to natural, which pulls sharply up to Sa. In Malkauns the Ni is komal and relaxed.' },
      { id: 'dhani', name: 'Dhani', tell: 'Dhani has Pa where Malkauns has komal Dha, and is far lighter.' },
      { id: 'madhukauns', name: 'Madhukauns', tell: 'Both slide from komal Ga to Sa. Madhukauns has tivra Ma and Pa. Malkauns has natural Ma and komal Dha, and no Pa.' },
    ],
    bandish: [{ title: 'Mukh mor mor muskat jaat', form: 'khayal, fast' }],
  },
  {
    id: 'bilaskhani-todi', name: 'Bilaskhani Todi', aliases: ['Bilaskhani'], thaat: 'Bhairavi',
    aroha: "S r g P d S'", avaroha: "r' n d , m g r , g r S",
    vadi: 'd', samvadi: 'g', nyas: ['g', 'd', 'r', 'P'], weak: ['m', 'n'], emphasis: 'both',
    pakad: ['r /g- , r g r S', 'r n. d. , S r g-', 'P d , m g r-', 'S r g P d-'],
    chalan: ["g P d S'", "r' n d- , m g r", 'd. S r g-', 'g /r- , S'],
    ornaments: ['Komal Ga is sung low, in the Todi manner, and swings toward Re.', 'Ma and Ni are used only coming down.'],
    prahar: [2], rasa: ['karuna (pathos)', 'bhakti (devotion)'],
    feeling: 'Grief held with dignity. Legend says Bilas Khan first sang it at the bier of his father, Tansen, and it still sounds like mourning that has found its composure.',
    confusables: [
      { id: 'bhairavi', name: 'Bhairavi', tell: 'Same notes, different grammar. If the line climbs through Ma and Ni, it is Bhairavi.' },
      { id: 'miyan-ki-todi', name: 'Miyan ki Todi', tell: 'Both dwell on Re and Ga. Miyan ki Todi has tivra Ma and natural Ni. Here both are lowered.' },
    ],
    bandish: [{ title: 'Neeke ghungariya', form: 'khayal' }],
    disputed: ['The time is given as early morning by some and late morning by others.'],
  },
];
