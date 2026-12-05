import { Effect } from 'effect'
import { parse, type DefaultTreeAdapterTypes } from 'parse5'

const previewImageKeys = ['og:image:secure_url', 'og:image', 'twitter:image']
const previewTimeoutMs = 3_000

function findElement(parent: DefaultTreeAdapterTypes.ParentNode | undefined, tagName: string) {
  for (const node of parent?.childNodes ?? []) {
    if ('tagName' in node && node.tagName === tagName) return node
  }
}

function findPreviewImage({ html, pageUrl }: { html: string; pageUrl: string }) {
  const root = findElement(parse(html), 'html')
  const head = findElement(root, 'head')
  const images = new Map<string, string>()

  for (const node of head?.childNodes ?? []) {
    if (!('tagName' in node) || node.tagName !== 'meta') continue

    const key = node.attrs.find(({ name }) => name === 'property' || name === 'name')?.value
    const content = node.attrs.find(({ name }) => name === 'content')?.value.trim()
    if (!key || !content || !previewImageKeys.includes(key) || images.has(key)) continue

    const url = URL.parse(content, pageUrl)
    if (url?.protocol === 'https:' && !url.username && !url.password) images.set(key, url.href)
  }

  for (const key of previewImageKeys) {
    const image = images.get(key)
    if (image) return image
  }
}

export function fetchPreviewImage(url: string) {
  return Effect.tryPromise(async (signal) => {
    const response = await fetch(url, {
      headers: { accept: 'text/html' },
      signal: AbortSignal.any([signal, AbortSignal.timeout(previewTimeoutMs)]),
    })
    if (!response.ok || !response.headers.get('content-type')?.startsWith('text/html')) {
      await response.body?.cancel()
      return undefined
    }

    return findPreviewImage({ html: await response.text(), pageUrl: response.url })
  }).pipe(
    Effect.orElseSucceed(() => undefined),
    Effect.runPromise,
  )
}
