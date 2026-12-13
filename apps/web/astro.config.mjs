// @ts-check

import mdx from '@astrojs/mdx'
import react from '@astrojs/react'
import tailwind from '@tailwindcss/vite'
import expressiveCode from 'astro-expressive-code'
import icon from 'astro-icon'
import { defineConfig } from 'astro/config'

// https://astro.build/config
export default defineConfig({
  site: import.meta.env.PROD ? 'https://mackie.underdown.wiki' : 'http://localhost:4321',
  output: 'static',
  redirects: {
    '/posts/deno-opentelemetry-quick-start':
      'https://macklinu.dev/writing/deno-opentelemetry-quick-start/',
    '/posts/luxon-month-view-calendar-helper':
      'https://macklinu.dev/writing/luxon-month-view-calendar-helper/',
    '/posts/npm-pack-dry-run': 'https://macklinu.dev/writing/npm-pack-dry-run/',
    '/posts/prefer-explicit-enumerated-states':
      'https://macklinu.dev/writing/prefer-explicit-enumerated-states/',
    '/posts/rails-month-view-calendar-helpers':
      'https://macklinu.dev/writing/rails-month-view-calendar-helpers/',
    '/posts/sst-cloudflare-worker-hono': 'https://macklinu.dev/writing/sst-cloudflare-worker-hono/',
    '/posts/the-power-of-no-restricted-syntax':
      'https://macklinu.dev/writing/the-power-of-no-restricted-syntax/',
    '/posts/using-tailwind-v4-with-storybook-v8':
      'https://macklinu.dev/writing/using-tailwind-v4-with-storybook-v8/',
    '/posts/using-zod-with-remix': 'https://macklinu.dev/writing/using-zod-with-remix/',
    '/notes/ci-and-deployment-with-alchemy':
      'https://macklinu.dev/writing/ci-and-deployment-with-alchemy/',
    '/notes/daily-skills-update': 'https://macklinu.dev/writing/daily-skills-update/',
    '/notes/opentui-react-cheatsheet': 'https://macklinu.dev/writing/opentui-react-cheatsheet/',
  },
  integrations: [
    react(),
    expressiveCode({
      emitExternalStylesheet: false,
      themes: ['github-light-high-contrast', 'github-dark-high-contrast'],
      themeCssSelector: (theme) => `[data-theme="${theme.type}"]`,
      useDarkModeMediaQuery: false,
      customizeTheme(theme) {
        theme.applyHueAndChromaAdjustments({
          accents: '#000000',
          backgrounds: '#000000',
        })
      },
      styleOverrides: {
        uiFontFamily: 'var(--font-mono)',
        codeFontFamily: 'var(--font-mono)',
        borderRadius: '0',
        borderWidth: '1px',
        borderColor: 'var(--line)',
        codeBackground: 'var(--surface)',
        focusBorder: 'var(--focus)',
        frames: {
          editorBackground: 'var(--surface)',
          editorTabBarBackground: 'var(--line)',
          terminalBackground: 'var(--surface)',
          terminalTitlebarBackground: 'var(--line)',
          terminalTitlebarForeground: 'var(--ink)',
          frameBoxShadowCssValue: 'none',
        },
      },
    }),
    mdx(),
    icon(),
  ],
  vite: {
    plugins: [tailwind()],
    server: {
      host: true,
      watch: {
        ignored: ['**/.alchemy/**'],
      },
    },
  },
})
