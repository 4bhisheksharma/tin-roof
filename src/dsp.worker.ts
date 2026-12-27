import { recipes, type Recipe } from './dsp.ts'

onmessage = ({ data }: MessageEvent<Recipe>) => {
  const clip = recipes[data]()
  postMessage({ name: data, ...clip }, { transfer: clip.channels.map((channel) => channel.buffer) })
}
