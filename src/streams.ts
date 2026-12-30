import { BufferAttribute } from 'three/webgpu'

// Fixed-size pages avoid copying millions of boxed numbers while arrays
// grow. The final, tightly packed buffers are the only ones held by the GPU.
const pageSize=4096*3 // common multiple of 2, 3 and 4

export class Channels {
  private pages:Float32Array[]=[]
  private page=new Float32Array(pageSize)
  private next=0
  private width:2|3|4
  constructor(width:2|3|4){ this.width=width }
  get length(){return pageSize*this.pages.length+this.next}
  push(a:number,b:number,c=0,d=0){
    if(this.next===pageSize){
      this.pages.push(this.page)
      this.page=new Float32Array(pageSize)
      this.next=0
    }
    const i=this.next
    this.page[i]=a
    this.page[i+1]=b
    if(this.width>=3)this.page[i+2]=c
    if(this.width===4)this.page[i+3]=d
    this.next+=this.width
  }
  transform(channel:number,fn:(n:number)=>number){
    const visit=(p:Float32Array,end:number)=>{
      for(let i=channel;i<end;i+=this.width)p[i]=fn(p[i])
    }
    for(const p of this.pages)visit(p,pageSize)
    visit(this.page,this.next)
  }
  finish(){
    const data=new Float32Array(this.length)
    for(let i=0;i<this.pages.length;i++)data.set(this.pages[i],i*pageSize)
    data.set(this.page.subarray(0,this.next),this.pages.length*pageSize)
    this.pages=[]
    this.next=0
    return new BufferAttribute(data,this.width)
  }
}

export class Triangles {
  private pages:Uint32Array[]=[]
  private page=new Uint32Array(pageSize)
  private next=0
  length=0
  push(...values:number[]){
    if(this.next+values.length>pageSize){
      this.pages.push(this.page.subarray(0,this.next))
      this.page=new Uint32Array(pageSize)
      this.next=0
    }
    this.page.set(values,this.next)
    this.next+=values.length
    this.length+=values.length
  }
  finish(vertices:number){
    const data=vertices<=65535?new Uint16Array(this.length):new Uint32Array(this.length)
    let cursor=0
    for(const p of this.pages){
      data.set(p,cursor)
      cursor+=p.length
    }
    data.set(this.page.subarray(0,this.next),cursor)
    this.pages=[]
    this.next=this.length=0
    return new BufferAttribute(data,1)
  }
}
