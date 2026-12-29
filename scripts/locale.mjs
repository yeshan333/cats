import { Converter } from 'opencc-js/cn2t'
import { pinyin } from 'pinyin-pro'
import { readFile, readdir, writeFile } from 'node:fs/promises'

const convert=Converter({ from:'cn', to:'tw' })
const words = new Set()
const phonetic = {}
for(const name of (await readdir('data')).filter(n=>n.startsWith('breeds-')).sort()){
  const records=JSON.parse(await readFile('data/'+name,'utf8'))
  for(const [id,v] of Object.entries(records)) {
    const values=[v.name.split('|')[0], ...v.aliases.split(' '), v.origin.split('|')[0]]
    const syllables=values.filter(s=>/[\u3400-\u9fff]/u.test(s)).map(s=>pinyin(s,{toneType:'none',type:'array'}))
    phonetic[id]=syllables.flatMap(a=>[a.join(''),a.map(s=>s[0]).join('')]).join(' ')
    for(const value of [v.name,v.lead,v.story,v.care,v.mood,v.origin,v.aliases,...v.marks.flat()])words.add(value.split('|')[0])
  }
}
// UI strings are simple bilingual literals, so the browser never needs to
// download the OpenCC or pinyin dictionaries.
for(const name of (await readdir('src')).filter(n=>n.endsWith('.ts')).sort()){
  const source=await readFile('src/'+name,'utf8')
  for(const match of source.matchAll(/['"`]([^'"\n`|]*[\u3400-\u9fff][^'"\n`|]*)\|/gu)) words.add(match[1])
}
const tw={}
for(const word of [...words].sort()){
  const result=convert(word)
  if(result!==word)tw[word]=result
}
const result=JSON.stringify({tw,phonetic},null,2)+'\n'
if(process.argv.includes('--check')){
  if(result!==await readFile('data/locale.json','utf8'))throw Error('Run npm run locale')
}else await writeFile('data/locale.json',result)
console.log(Object.keys(tw).length+' traditional forms, '+Object.keys(phonetic).length+' search keys')
