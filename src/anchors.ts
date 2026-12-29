import type { BreedId } from './coats.ts'
import type { Part } from './collection.ts'

// Coordinates are in percent of a 4:5 portrait, in the same order as marks.
// These are deliberately separate from the 3D specimen's local coordinates.
export type Pin=[number,number]
const pins:Record<BreedId,[Pin,Pin,Pin]>={
  ragdoll:[[43,20],[27,46],[76,84]],
  'british-shorthair':[[48,20],[31,46],[39,90]],
  'maine-coon':[[54,14],[37,27],[69,87]],
  siamese:[[54,11],[35,18],[36,89]],
  bengal:[[45,10],[70,55],[74,88]],
  persian:[[47,11],[36,22],[28,46]],
  'russian-blue':[[46,19],[30,47],[37,87]],
  'american-shorthair':[[34,24],[65,53],[32,89]],
  'devon-rex':[[59,11],[29,18],[65,55]],
  'norwegian-forest':[[48,10],[33,22],[29,45]],
  sphynx:[[53,14],[34,19],[32,42]],
  abyssinian:[[55,13],[34,17],[60,52]],
  birman:[[47,22],[27,46],[33,89]],
  bombay:[[45,20],[35,25],[65,52]],
  ragamuffin:[[44,21],[30,46],[72,86]],
  'scottish-fold':[[48,11],[29,13],[71,91]],
  siberian:[[45,21],[28,44],[34,90]],
  'turkish-angora':[[55,11],[35,19],[73,86]],
  exotic:[[55,10],[37,21],[31,46]],
  'egyptian-mau':[[43,19],[65,52],[33,90]],
  oriental:[[55,14],[34,14],[72,91]],
  'li-hua':[[47,20],[65,55],[73,91]],
  'japanese-bobtail':[[51,14],[67,55],[84,70]],
  'american-curl':[[56,11],[31,18],[73,90]],
  chartreux:[[46,20],[39,24],[31,46]],
  'selkirk-rex':[[38,22],[30,47],[74,88]],
  somali:[[45,20],[65,51],[74,90]],
  'turkish-van':[[50,12],[68,55],[74,90]],
  korat:[[45,21],[37,26],[64,54]],
  manx:[[24,45],[28,94],[91,66]],
  burmese:[[43,21],[29,43],[66,54]],
  'khao-manee':[[44,19],[36,24],[65,58]],
  singapura:[[57,13],[32,19],[65,52]],
  'havana-brown':[[47,20],[39,23],[65,54]],
  laperm:[[51,10],[32,45],[75,88]],
  ocicat:[[38,19],[66,53],[68,92]],
  balinese:[[44,18],[63,54],[73,89]],
  'cornish-rex':[[51,13],[64,52],[34,92]],
  tonkinese:[[45,21],[37,25],[66,56]],
  'american-bobtail':[[38,21],[32,93],[87,61]],
  'american-wirehair':[[54,13],[37,24],[68,56]],
  burmilla:[[45,21],[35,25],[67,54]],
  lykoi:[[57,13],[39,27],[64,54]],
  toyger:[[49,13],[65,55],[72,91]],
  snowshoe:[[44,21],[36,24],[30,94]],
  'british-longhair':[[43,18],[29,46],[73,86]],
  thai:[[45,20],[37,25],[33,93]],
  'colorpoint-shorthair':[[55,13],[33,16],[70,93]],
}
export function anchor(id:BreedId,index:number) {return pins[id][index]}
// Place the actual pin beside the iris or below the nose so the feature
// remains visible even before the reader opens the detail view.
export function marker(id:BreedId,index:number,part:Part) {
  const [cx,cy]=anchor(id,index)
  const flip=part==='chest'||part==='paw'||part==='nose'||(part==='eye'&&index===1)
  return {
    flip,
    x:cx+(part==='eye'?(flip?-5:7):part==='nose'?-6:0),
    y:cy+(part==='eye'?1:part==='nose'?3:0)
  }
}
