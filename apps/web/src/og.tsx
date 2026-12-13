import heart from '/favicon.svg?raw'

import silly from './assets/silly.png?inline'

const roseHeart = `data:image/svg+xml;base64,${Buffer.from(heart.replace('currentColor', '#f08390')).toString('base64')}`

export function entryImage({
  title,
  description,
  label,
}: {
  title: string
  description: string
  label?: string
}) {
  return (
    <div
      style={{
        display: 'flex',
        boxSizing: 'border-box',
        width: '100%',
        height: '100%',
        padding: 32,
        backgroundColor: '#231e20',
        color: '#fbf4ef',
        fontFamily: 'Archivo',
      }}
    >
      <div
        style={{
          display: 'flex',
          boxSizing: 'border-box',
          width: '100%',
          border: '1px solid #695a5d',
        }}
      >
        <div
          style={{
            display: 'flex',
            flex: 1,
            flexDirection: 'column',
            padding: '40px 48px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src={roseHeart} width={26} height={26} alt='' />
            <span style={{ fontSize: 24, color: '#e4d6d5' }}>Mackie Underdown</span>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              margin: 'auto 0',
            }}
          >
            {label && (
              <span
                style={{
                  marginBottom: 14,
                  color: '#e4d6d5',
                  fontSize: 22,
                }}
              >
                {label}
              </span>
            )}
            <h1
              style={{
                maxWidth: 660,
                margin: 0,
                fontFamily: 'Source Serif 4',
                fontSize: 72,
                fontWeight: 600,
                lineHeight: 1.02,
                letterSpacing: '-0.015em',
              }}
            >
              {title}
            </h1>
            <p
              style={{
                maxWidth: 620,
                margin: '24px 0 0',
                color: '#e4d6d5',
                fontSize: 25,
                lineHeight: 1.35,
              }}
            >
              {description}
            </p>
          </div>

          <span
            style={{
              color: '#e4d6d5',
              fontSize: 22,
              letterSpacing: '0.02em',
            }}
          >
            mackie.underdown.wiki
          </span>
        </div>

        <aside
          style={{
            display: 'flex',
            boxSizing: 'border-box',
            flexShrink: 0,
            width: 280,
            overflow: 'hidden',
            borderLeft: '1px solid #695a5d',
          }}
        >
          <img
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center',
            }}
            src={silly}
            alt=''
          />
        </aside>
      </div>
    </div>
  )
}
