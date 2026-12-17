import { getCollection, type CollectionEntry } from 'astro:content'
import { Context, DateTime, Effect, Layer } from 'effect'

type ContentRoute = {
  readonly href: string
  readonly entry: CollectionEntry<'articles'>
}

type Entry = {
  readonly title: string
  readonly description: string
  readonly href: string
  readonly publicationDate: DateTime.Utc
}

interface EntryServiceShape {
  readonly list: () => Effect.Effect<readonly Entry[]>
  readonly listContentRoutes: () => Effect.Effect<readonly ContentRoute[]>
}

export class EntryService extends Context.Service<EntryService, EntryServiceShape>()(
  '@mackie/EntryService',
) {}

export const layer = Layer.sync(EntryService, () => {
  const listContentRoutes = Effect.fn('EntryService.listContentRoutes')(function* () {
    const articles = yield* Effect.tryPromise(() => getCollection('articles')).pipe(Effect.orDie)
    return articles.map((entry) => ({ entry, href: `/posts/${entry.id}` }))
  })

  const list = Effect.fn('EntryService.list')(() =>
    listContentRoutes().pipe(
      Effect.map((routes) =>
        routes
          .map(({ entry, href }) => ({
            title: entry.data.title,
            description: entry.data.description,
            publicationDate: DateTime.makeUnsafe(entry.data.date),
            href,
          }))
          .sort(
            (left, right) =>
              right.publicationDate.epochMilliseconds - left.publicationDate.epochMilliseconds,
          ),
      ),
    ),
  )

  return EntryService.of({ list, listContentRoutes })
})
