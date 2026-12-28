import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { defineCollection, reference } from 'astro:content'

import { wishlistCategories } from './lib/WishlistCategories'

const articles = defineCollection({
  loader: glob({ base: './src/data/posts', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    date: z.iso.date(),
    updatedAt: z.iso.datetime().optional(),
    topics: z.array(z.string().trim().min(1)).max(4).default([]),
    related: z.array(z.string().trim().min(1)).max(6).default([]),
  }),
})

const placeCategory = z.enum([
  'food',
  'coffee',
  'books',
  'art',
  'nature',
  'shopping',
  'community',
  'sights',
  'transit',
])

const places = defineCollection({
  loader: glob({ base: './src/data/places', pattern: '**/*.md' }),
  schema: z.union([
    z.object({
      kind: z.literal('place').default('place'),
      title: z.string().trim().min(1),
      category: placeCategory,
      city: z.string().trim().min(1),
      address: z.string().trim().min(1),
      latitude: z.number().gte(-90).lte(90),
      longitude: z.number().gte(-180).lte(180),
      appleMapsPlaceId: z.string().trim().min(1).optional(),
      appleMapsUrl: z.url(),
      tags: z.array(z.string().trim().min(1)).default([]),
    }),
    z.object({
      kind: z.literal('neighborhood'),
      title: z.string().trim().min(1),
      city: z.string().trim().min(1),
      boundary: z.object({
        type: z.literal('Polygon'),
        coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))).min(1),
      }),
    }),
  ]),
})

const placeGuides = defineCollection({
  loader: glob({ base: './src/data/place-guides', pattern: '**/*.md' }),
  schema: z.object({
    kind: z.literal('place').default('place'),
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
  }),
})

const projects = defineCollection({
  loader: glob({ base: './src/data/projects', pattern: '**/*.yaml' }),
  schema: z.object({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    href: z.url(),
  }),
})

const wishlist = defineCollection({
  loader: glob({ base: './src/data/wishlist', pattern: '*.yaml' }),
  schema: ({ image }) => {
    const imageFields = z.strictObject({
      src: image(),
      treatment: z.enum(['plain', 'light-inset-in-dark-mode']).default('plain'),
    })

    const wishFields = z.strictObject({
      title: z.string().trim().min(1),
      description: z.string().trim().min(1).optional(),
      pinned: z.boolean().default(false),
      categories: z.array(z.enum(wishlistCategories.map(({ id }) => id))).min(1),
      under50: z.boolean().default(false),
      updatedAt: z.iso.date(),
      image: z.discriminatedUnion('kind', [
        imageFields.extend({ kind: z.literal('decorative') }),
        imageFields.extend({
          kind: z.literal('informative'),
          alt: z.string().trim().min(1),
        }),
      ]),
    })

    return z.discriminatedUnion('kind', [
      wishFields.extend({
        kind: z.literal('merchant'),
        merchant: z.string().trim().min(1),
        url: z.url({ protocol: /^https$/ }),
      }),
      wishFields.extend({ kind: z.literal('email'), email: z.email() }),
    ])
  },
})

const books = defineCollection({
  loader: glob({ base: './src/data/books', pattern: '*.yaml' }),
  schema: z.strictObject({
    title: z.string().trim().min(1),
    author: z.string().trim().min(1),
    audience: z.enum(['adult', 'children']).default('adult'),
    status: z.enum(['not-started', 'in-progress', 'completed']),
    wish: reference('wishlist').optional(),
  }),
})

const albums = defineCollection({
  loader: glob({ base: './src/data/albums', pattern: '*.yaml' }),
  schema: z.strictObject({
    title: z.string().trim().min(1),
    artist: z.string().trim().min(1),
  }),
})

const watchTitle = z.strictObject({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1).optional(),
  audience: z.enum(['adult', 'children']).default('adult'),
})

const movies = defineCollection({
  loader: glob({ base: './src/data/movies', pattern: '*.yaml' }),
  schema: watchTitle,
})

const shows = defineCollection({
  loader: glob({ base: './src/data/shows', pattern: '*.yaml' }),
  schema: watchTitle,
})

export const collections = {
  albums,
  articles,
  books,
  movies,
  places,
  placeGuides,
  projects,
  shows,
  wishlist,
}
