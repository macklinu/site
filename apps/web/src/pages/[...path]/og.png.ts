import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from 'astro'
import { Effect, Layer, Match } from 'effect'

import { cheatsheets } from '~/lib/Cheatsheets'
import * as EntryService from '~/lib/EntryService'
import { renderOpenGraphImageResponse } from '~/lib/OpenGraph'
import { staticPageMetadata } from '~/lib/PageMetadata'
import * as PlaceService from '~/lib/PlaceService'
import { entryImage } from '~/og'

const contentLabel = Match.type<EntryService.EntryKind | 'place'>().pipe(
  Match.when('article', () => 'Post'),
  Match.when('note', () => 'Note'),
  Match.when('demo', () => 'Demo'),
  Match.when('guide', () => 'Guide'),
  Match.when('place', () => 'Place'),
  Match.exhaustive,
)

const imagePath = ({
  pathname,
  entry,
}: {
  pathname: string
  entry: Parameters<typeof entryImage>[0]
}) => ({
  params: { path: pathname.slice(1) || undefined },
  props: { entry },
})

export const getStaticPaths = (() =>
  Effect.runPromise(
    Effect.gen(function* () {
      const entryService = yield* EntryService.EntryService
      const placeService = yield* PlaceService.PlaceService
      const [routes, placeGuide] = yield* Effect.all(
        [entryService.listContentRoutes(), placeService.getGuide('san-francisco')],
        { concurrency: 'unbounded' },
      )

      return [
        ...Object.entries(staticPageMetadata).map(([pathname, entry]) =>
          imagePath({ pathname, entry }),
        ),
        ...routes.map(
          ({
            kind,
            entry: {
              id,
              data: { title, description, kind: contentKind },
            },
          }) =>
            imagePath({
              pathname: `/${kind}/${id}`,
              entry: { title, description, label: contentLabel(contentKind) },
            }),
        ),
        ...Object.entries(cheatsheets).map(([slug, sheet]) =>
          imagePath({
            pathname: `/cheatsheets/${slug}`,
            entry: { ...sheet, label: 'Cheat sheet' },
          }),
        ),
        imagePath({
          pathname: `/places/${placeGuide.id}`,
          entry: {
            title: placeGuide.data.title,
            description: placeGuide.data.description,
            label: contentLabel(placeGuide.data.kind),
          },
        }),
      ]
    }).pipe(Effect.provide(Layer.mergeAll(EntryService.layer, PlaceService.layer))),
  )) satisfies GetStaticPaths

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({ props }) =>
  Effect.runPromise(renderOpenGraphImageResponse(entryImage(props.entry)))
