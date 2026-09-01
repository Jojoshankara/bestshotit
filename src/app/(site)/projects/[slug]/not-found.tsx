import Link from 'next/link';

export default function ProjectNotFound() {
  return (
    <main id="main" className="flex flex-1 items-center">
      <div className="page section">
        <p className="t-meta">404</p>
        <h1 id="main-heading" className="t-h1 mt-5 max-w-[16ch]">
          That project isn&rsquo;t here.
        </h1>
        <p className="t-body mt-5 max-w-[44ch]">
          The link may be out of date, or the project may have been unpublished.
        </p>
        <Link href="/projects" className="btn mt-9">
          View all projects
        </Link>
      </div>
    </main>
  );
}
