import type { Metadata } from "next";
import { books, type Book } from "@/content/site";
import { PageHeader, link, mono, row } from "../section";
import { RecommendForm } from "./recommend-form";

const description = "What I'm reading, what's next, and what I've finished. Technical and otherwise.";

export const metadata: Metadata = {
  title: "Library",
  description,
  alternates: { canonical: "/library" },
  openGraph: { type: "website", url: "/library", title: "Library", description },
};

const groups: { status: Book["status"]; title: string }[] = [
  { status: "reading", title: "Currently reading" },
  { status: "to-read", title: "Up next" },
  { status: "read", title: "Read" },
];

export default function LibraryIndex() {
  return (
    <section className="py-12 sm:py-16">
      <PageHeader label="Index" title="Library" blurb={description} />

      {groups.map(({ status, title }) => {
        const list = books.filter((book) => book.status === status);
        if (list.length === 0) return null;
        return (
          <section key={status} aria-labelledby={`${status}-heading`} className="mt-12">
            <h2 id={`${status}-heading`} className="text-2xl">
              {title}
            </h2>
            <ul className="mt-4">
              {list.map((book) => (
                <li key={book.title} className={row}>
                  {/* Plain img: the site is a static export, so there's no image optimiser to route through. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={book.cover ?? `https://covers.openlibrary.org/b/isbn/${book.isbn}-M.jpg`}
                    alt={`Cover of ${book.title}`}
                    width={96}
                    height={144}
                    loading="lazy"
                    className="h-36 w-24 rounded-sm border border-line bg-line object-cover"
                  />
                  <div>
                    <p className={mono}>{book.kind === "technical" ? "Technical" : "Non-technical"}</p>
                    <h3 className="mt-2 text-lg">{book.title}</h3>
                    <p className="mt-1 text-muted">{book.author}</p>
                    <a href={book.href} rel="noopener" className={`${link} mt-3 inline-block py-1 font-semibold`}>
                      Find it<span className="sr-only">: {book.title}</span> →
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section aria-labelledby="recommend-heading" className="mt-16 border-t border-line pt-12">
        <h2 id="recommend-heading" className="text-2xl">
          Recommend a book
        </h2>
        <p className="mt-2 max-w-2xl text-muted">
          Read something I should pick up? Tell me. Leave your name or stay anonymous.
        </p>
        <RecommendForm />
      </section>
    </section>
  );
}
