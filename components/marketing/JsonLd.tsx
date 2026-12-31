/**
 * Renders schema.org JSON-LD. `<` is escaped so a stray "</script>" inside a
 * string can never close the tag. Only static, server-authored data goes here.
 */
export default function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
