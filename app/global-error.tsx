"use client";

// Last-resort boundary: replaces the root layout, so it brings its own <html>.
export default function GlobalError({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f5f0e6", color: "#1d1a15" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
          <div>
            <h1 style={{ fontSize: 32, fontWeight: 500 }}>Something went wrong.</h1>
            <p style={{ color: "#5a5348" }}>Please reload the page.</p>
            <button
              onClick={() => unstable_retry()}
              style={{ marginTop: 16, padding: "10px 20px", background: "#1d1a15", color: "#f5f0e6", border: 0, cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
