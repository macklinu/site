import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from 'astro'
import { Effect } from 'effect'

import * as EntryService from '~/lib/EntryService'
import { renderOpenGraphImageResponse } from '~/lib/OpenGraph'
import { entryImage } from '~/og'

type ImageEntry = Parameters<typeof entryImage>[0]

const pageModules = import.meta.glob<{ getPageMetadata?: () => ImageEntry | Promise<ImageEntry> }>([
  '../**/*.astro',
  '!../404.astro',
  '!../**/_*.astro',
  '!../**/_*/**',
])

const imagePath = ({ pathname, entry }: { pathname: string; entry: ImageEntry }) => ({
  params: { path: pathname.slice(1) || undefined },
  props: { entry },
})

const listPageImages = () =>
  Promise.all(
    Object.entries(pageModules)
      .filter(([file]) => !file.includes('['))
      .map(async ([file, loadPage]) => {
        const { getPageMetadata } = await loadPage()
        if (!getPageMetadata) {
          throw new Error(`${file} must export getPageMetadata to generate its Open Graph image`)
        }

        const pathname = file.slice(2, -'.astro'.length).replace(/\/index$/, '') || '/'
        return imagePath({ pathname, entry: await getPageMetadata() })
      }),
  )

export const getStaticPaths = (async () => {
  const [pageImages, routes] = await Promise.all([
    listPageImages(),
    Effect.runPromise(
      EntryService.EntryService.use((service) => service.listContentRoutes()).pipe(
        Effect.provide(EntryService.layer),
      ),
    ),
  ])

  return [
    ...pageImages,
    ...routes.map(({ href, entry }) =>
      imagePath({
        pathname: href,
        entry: {
          title: entry.data.title,
          description: entry.data.description,
          label: 'Post',
        },
      }),
    ),
  ]
}) satisfies GetStaticPaths

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({ props }) =>
  Effect.runPromise(renderOpenGraphImageResponse(entryImage(props.entry)))
