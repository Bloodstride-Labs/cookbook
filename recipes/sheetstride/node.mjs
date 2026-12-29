import {readFile} from 'node:fs/promises'
import {createSheetstride} from './web/sheetstride.mjs'
export {createSheetstride}
export async function load(){
  return createSheetstride(await readFile(new URL('./web/sheetstride.wasm',import.meta.url)))
}
