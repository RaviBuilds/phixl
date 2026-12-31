import Image from "next/image";
import Link from "next/link";
import plate from "@/public/img2.jpg";
import Wordmark from "@/components/site/Wordmark";
import Container from "@/components/site/Container";

interface AuthShellProps {
  title: React.ReactNode;
  intro?: React.ReactNode;
  children: React.ReactNode;
  /** Small print under the form. */
  footer?: React.ReactNode;
}

/** Frame for log in, sign up and password pages: form on the left, a print on the right. */
export default function AuthShell({ title, intro, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-rule">
        <Container className="flex h-[68px] items-center justify-between">
          <Wordmark />
          <Link href="/" className="text-sm text-graphite-soft hover:text-graphite">
            Back to the site
          </Link>
        </Container>
      </header>

      <Container className="grid flex-1 gap-14 py-12 sm:py-16 lg:grid-cols-12 lg:items-center">
        <main className="lg:col-span-5">
          <h1 className="font-display text-[clamp(2.6rem,5vw,4rem)] leading-[0.98] tracking-[-0.02em]">{title}</h1>
          {intro && <div className="mt-4 max-w-md text-[16px] leading-[1.7] text-graphite-soft">{intro}</div>}
          <div className="mt-9 max-w-md">{children}</div>
          {footer && <div className="mt-8 max-w-md text-sm text-graphite-soft">{footer}</div>}
        </main>

        <aside aria-hidden className="hidden lg:col-span-6 lg:col-start-7 lg:block">
          <div className="print-frame mx-auto max-w-md rotate-[2deg]">
            <Image src={plate} alt="" sizes="440px" className="aspect-square w-full object-cover" priority />
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite-faint">
              Plate 01 · restored
            </p>
          </div>
          <p className="mx-auto mt-10 max-w-md font-display text-2xl italic leading-snug text-graphite-soft">
            &ldquo;Some photographs only exist once.&rdquo;
          </p>
        </aside>
      </Container>
    </div>
  );
}
