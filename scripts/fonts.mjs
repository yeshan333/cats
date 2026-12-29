// Optional rebuild of the bundled OFL subsets. Input files are the variable
// NotoSerifSC[wght], Fraunces-Italic and DMSans fonts from google/fonts.
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { Converter } from 'opencc-js/cn2t'

const traditional=Converter({from:'cn',to:'tw'})
const data=(await Promise.all((await readdir('data')).filter(name=>name.startsWith('breeds-')).map(async name=>
  Object.values(JSON.parse(await readFile('data/'+name,'utf8'))).map(row=>row.name.split('|')[0]).join('')))).join('')
const headings='猫咪品种知识博物馆馆藏我的收藏展厅漫游品种图鉴特征图谱猫咪对比双猫对比识猫测验看图猜猫观察手记全部关于档案猜猜我是谁挑选新一轮探索不同的猫朋友已看过没有找到匹配的开始答题观察笔记答对了再试试照片来源与许可'
const text=data+headings
await mkdir('.artifacts',{recursive:true})
await mkdir('assets/fonts',{recursive:true})
await writeFile('.artifacts/glyphs.txt',[...new Set(text+traditional(text))].join(''))
for(const font of ['notoserifsc','dmsans','fraunces']){
  execFileSync('uv',['run','--with','fonttools','--with','brotli','pyftsubset','.tools/'+font+'.ttf',
    font==='notoserifsc'?'--text-file=.artifacts/glyphs.txt':'--unicodes=U+0000-00FF,U+2000-206F,U+2190-21FF',
    '--layout-features=*','--flavor=woff2','--output-file=assets/fonts/'+font+'.woff2'],{stdio:'inherit'})
}
