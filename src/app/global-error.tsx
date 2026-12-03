'use client';

/** The last safety net: it replaces the whole page when even the page frame fails, so it brings its own styles. */
export default function GlobalError({ retry, reset }: { error: unknown; retry?: () => void; reset?: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#16120f', color: '#fbfaf7', fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif', padding: 24, textAlign: 'center' }}>
        <title>Mehrora</title>
        <div style={{ maxWidth: 420 }}>
          <p style={{ margin: 0, fontSize: 14, letterSpacing: '0.32em', color: '#efd994' }}>MEHRORA</p>
          <h1 style={{ margin: '24px 0 12px', fontSize: 32, fontWeight: 400, lineHeight: 1.2 }}>The shop is taking a moment</h1>
          <p style={{ margin: 0, lineHeight: 1.6, color: '#d8cfbf' }}>Something went wrong on our side. Your bag is safe. Please try again in a few seconds.</p>
          <button type="button" onClick={() => (retry ?? reset)?.()} style={{ marginTop: 28, padding: '14px 28px', border: 0, borderRadius: 999, background: '#c9a14a', color: '#16120f', fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
