import {readFile,stat} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {loadVision} from '../site/vision.mjs'
const api=await loadVision()

export function run(bytes,cutoff='auto'){
  let pos=0
  const space=b=>b===32||b===9||b===10||b===13
  function token(){
    while(pos<bytes.length){
      if(space(bytes[pos]))pos++
      else if(bytes[pos]===35){while(pos<bytes.length&&bytes[pos]!==10)pos++}
      else break
    }
    const start=pos
    while(pos<bytes.length&&!space(bytes[pos])&&bytes[pos]!==35)pos++
    if(pos===start||pos-start>12)throw Error('Invalid PGM header')
    return String.fromCharCode(...bytes.subarray(start,pos))
  }
  if(token()!=='P5')throw Error('Expected P5 grayscale image')
  const w=token(),h=token(),width=Number(w),height=Number(h)
  if(![w,h].every(s=>/^[0-9]+$/.test(s))||!width||!height||width*height>4194304||
    token()!=='255'||!space(bytes[pos]))throw Error('Expected a P5 image up to 4 megapixels with maxval 255')
  pos++
  if(bytes[pos-1]===13&&bytes[pos]===10&&bytes.length-pos===width*height+1)pos++
  if(bytes.length-pos!==width*height)throw Error('Incorrect pixel count')
  const image={width,height,data:bytes.subarray(pos)}
  const [threshold,mask]=api.threshold(image,cutoff==='auto'?0:Number(cutoff),255,
    cutoff==='auto'?api.THRESH_OTSU:api.THRESH_BINARY)
  const objects=api.measureComponents(mask,8)
  const components=objects.length
  const {contours}=api.findContours(mask,api.RETR_EXTERNAL)
  return {width,height,threshold,...api.measure(mask),components,objects,
    outlines:contours.map(c=>({area:api.contourArea(c),perimeter:api.arcLength(c,true),points:c.length/2}))}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const [source,...options]=process.argv.slice(2)
    if(!source)throw Error('Usage: node tools/objects.mjs INPUT 127')
    const info=await stat(source)
    if(!info.isFile()||info.size>64*1024*1024)throw Error('Expected a regular file within the size limit')
    const raw=await readFile(source)
    if(raw.length>64*1024*1024)throw Error('File grew beyond the size limit')
    const input=raw
    console.log(JSON.stringify(run(input,...options)))
  }catch(error){
    console.error(error.message)
    process.exitCode=1
  }
}
