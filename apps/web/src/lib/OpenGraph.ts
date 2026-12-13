import archivo from '@fontsource/archivo/files/archivo-latin-400-normal.woff?inline'
import sourceSerif from '@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff?inline'
import { Resvg } from '@resvg/resvg-js'
import { Effect } from 'effect'
import type { ReactNode } from 'react'
import satori from 'satori'

const fonts = [
  {
    name: 'Archivo',
    data: Buffer.from(archivo.slice(archivo.indexOf(',') + 1), 'base64'),
    weight: 400,
    style: 'normal',
  },
  {
    name: 'Source Serif 4',
    data: Buffer.from(sourceSerif.slice(sourceSerif.indexOf(',') + 1), 'base64'),
    weight: 600,
    style: 'normal',
  },
] satisfies Parameters<typeof satori>[1]['fonts']

export const renderOpenGraphImageResponse = Effect.fn('OpenGraph.renderImageResponse')(function* (
  element: ReactNode,
) {
  const svg = yield* Effect.tryPromise(() =>
    satori(element, {
      width: 1200,
      height: 630,
      embedFont: true,
      fonts,
    }),
  )
  const png = yield* Effect.sync(() => new Resvg(svg).render().asPng())

  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  })
})
