import { getCollection, getEntry, type CollectionEntry } from 'astro:content'
import { Context, Effect, Layer } from 'effect'

type Place = CollectionEntry<'places'>
export type PlaceGuideId = CollectionEntry<'placeGuides'>['id']

interface PlaceServiceShape {
  readonly getGuide: (id: PlaceGuideId) => Effect.Effect<CollectionEntry<'placeGuides'>>
  readonly list: (city: string) => Effect.Effect<readonly Place[]>
}

export class PlaceService extends Context.Service<PlaceService, PlaceServiceShape>()(
  '@mackie/PlaceService',
) {}

export const layer = Layer.sync(PlaceService, () => {
  const getGuide = Effect.fn('PlaceService.getGuide')(function* (id: PlaceGuideId) {
    return yield* Effect.tryPromise(() => getEntry({ collection: 'placeGuides', id })).pipe(
      Effect.filterOrFail(
        (guide): guide is CollectionEntry<'placeGuides'> => guide !== undefined,
        () => new Error(`Place guide not found: ${id}`),
      ),
      Effect.orDie,
    )
  })

  const list = Effect.fn('PlaceService.list')(function* (city: string) {
    return yield* Effect.tryPromise(() =>
      getCollection('places', ({ data }) => data.city === city),
    ).pipe(Effect.orDie)
  })

  return PlaceService.of({ getGuide, list })
})
