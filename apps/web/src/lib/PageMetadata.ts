import { author } from '~/lib/Author'

export const staticPageMetadata = {
  '/': {
    title: author.name,
    description: 'A personal wiki by Mackie Underdown.',
  },
  '/about': {
    title: 'About',
    description: author.bio,
  },
  '/cheatsheets': {
    title: 'Cheatsheets',
    description: 'Printable references for the tools I use.',
  },
  '/wishlist': {
    title: 'Wish list',
    description: 'A list of various things I would love to buy or receive as gifts.',
  },
}
