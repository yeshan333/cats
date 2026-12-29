// One example coat for each exhibit. The collection describes the full range separately.
export type Paint = 'solid'|'rag'|'point'|'tabby'|'rosette'|'mau'|'mackerel'|'ticked'|'smoke'|'van'|'tux'|'calico'|'gloves'|'wolf'|'shoe'|'chinchilla'
export type Shape = 'round'|'doll'|'forest'|'wedge'|'pixie'|'oriental'|'natural'|'persian'|'lynx'|'flat'|'sport'
export type Ears = 'normal'|'curl'|'fold'|'tips'
export type Tail = 'normal'|'bob'|'none'|'pom'
export type Fur = 'short'|'long'|'silky'|'rex'|'wool'|'wire'|'bare'|'sparse'
export interface Coat {
  shape: Shape
  fur: Fur
  paint: Paint
  base: string
  dark: string
  iris: string
  ears: Ears
  tail: Tail
  nose: string
  odd?: string
}
const blue = '#56b0e0', honey = '#e9a140', jade = '#86bf87', lime = '#b9ce62', copper = '#e18434'
const black = '#302c32', seal = '#573939', snow = '#fff9f2', pink = '#e08a84'
function coat(shape: Shape, fur: Fur, paint: Paint, base: string, dark: string, iris: string, nose=pink, ears: Ears='normal', tail: Tail='normal'): Coat {
  return { shape, fur, paint, base, dark, iris, ears, tail, nose }
}
export const coats = {
  ragdoll: coat('doll','silky','rag','#ead7c6','#654438',blue),
  'british-shorthair': coat('round','short','solid','#7e8798','#515968',copper,'#453f4b'),
  'maine-coon': coat('lynx','long','tabby','#ae8766','#3e2b24','#b5c674','#a45c50','tips'),
  siamese: coat('wedge','short','point','#f5dfbe','#452e2a','#539aea','#302122'),
  bengal: coat('sport','short','rosette','#d49245','#442719',lime,'#954830'),
  persian: coat('persian','long','solid',snow,'#ebdaca',honey),
  'russian-blue': coat('natural','short','solid','#748496','#485667','#69be80','#403e4c'),
  'american-shorthair': coat('round','short','tabby','#cccbc7','#38343a','#beba54','#b76762'),
  'devon-rex': coat('pixie','rex','tux','#db9d64','#aa6441',jade),
  'norwegian-forest': coat('forest','long','tabby','#915b38','#422c27',lime,'#bb7464','tips'),
  sphynx: coat('pixie','bare','solid','#e4b2a2','#b88178','#85bdaf','#ba7d7b'),
  abyssinian: coat('sport','short','ticked','#c16a36','#5e361e',lime,'#ab6143'),
  birman: coat('doll','silky','gloves','#fff0da',seal,blue,'#38252b'),
  bombay: coat('round','short','solid',black,'#130f17',copper,'#231b25'),
  ragamuffin: coat('doll','long','tux','#ce8b5e','#9b5c39',honey),
  'scottish-fold': coat('round','short','mackerel','#e3ac71','#9a5529',honey,pink,'fold'),
  siberian: coat('doll','long','mackerel','#b89c82','#544135',lime,'#a16554'),
  'turkish-angora': { ...coat('wedge','silky','solid',snow,'#ead9d2',blue), odd: honey },
  exotic: coat('flat','short','tux','#cd733d','#ac592a',copper),
  'egyptian-mau': coat('sport','short','mau','#d6d2c7','#4c4844',lime,'#a16052'),
  oriental: coat('oriental','short','solid','#3f3434','#241e25',jade,'#332429'),
  'li-hua': coat('natural','short','mackerel','#ae8961','#422e23','#cbd561','#984c3b'),
  'japanese-bobtail': coat('natural','short','calico',snow,black,honey,pink,'normal','pom'),
  'american-curl': coat('natural','silky','tux','#946f5a','#523930',lime,pink,'curl'),
  chartreux: coat('natural','short','solid','#606c80','#414858',copper,'#3d3b44'),
  'selkirk-rex': coat('round','wool','tux','#91877e','#655b54',honey),
  somali: coat('sport','silky','ticked','#bc6030','#4c281a',lime,'#9e5442'),
  'turkish-van': coat('forest','silky','van',snow,'#c16a39',honey),
  korat: coat('natural','short','solid','#677789','#4a5464','#86ce81','#403e4c'),
  manx: coat('round','short','tux','#3e393a','#292426',honey,pink,'normal','none'),
  burmese: coat('round','short','solid','#704e40','#4d3027','#f5c55c','#452925'),
  'khao-manee': { ...coat('natural','short','solid',snow,'#efdfd1',honey), odd: blue },
  singapura: coat('pixie','short','ticked','#d3b390','#886449','#b6c861','#ad685d'),
  'havana-brown': coat('wedge','short','solid','#724634','#3b241c','#8dcc82','#8e544c'),
  laperm: coat('natural','wool','mackerel','#f2c499','#b46632',lime),
  ocicat: coat('sport','short','mau','#cb9464','#64361f',honey,'#a85a42'),
  balinese: coat('wedge','silky','point','#fff2dd','#84503d',blue,'#61372b'),
  'cornish-rex': coat('wedge','rex','calico',snow,black,honey),
  tonkinese: coat('natural','short','point','#caa386','#775044','#65c4b9','#4c3531'),
  'american-bobtail': coat('lynx','silky','mackerel','#aa8360','#38271d',honey,'#985b4a','tips','bob'),
  'american-wirehair': coat('natural','wire','tux','#c67b46','#995122',honey),
  burmilla: coat('natural','short','chinchilla','#faf6ef','#747075',jade),
  lykoi: coat('wedge','sparse','wolf','#655e5b','#302831',honey,'#524042'),
  toyger: coat('sport','short','mackerel','#dd8336','#3a241c',honey,'#9a4b3b'),
  snowshoe: coat('natural','short','shoe','#dcc1a1','#503731',blue),
  'british-longhair': coat('round','long','chinchilla','#f7d498','#ce8549',jade),
  thai: coat('natural','short','point','#efddc7','#776a6b',blue,'#4c4146'),
  'colorpoint-shorthair': coat('wedge','short','point','#fff1dc','#d47d3e',blue),
} satisfies Record<string, Coat>
export type BreedId = keyof typeof coats
export const ids = Object.keys(coats) as BreedId[]
