import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
      <h1 className="font-serif text-2xl font-semibold">Page not found</h1>
      <Link href="/" className="mt-3 text-accent underline underline-offset-2">
        Back to VitaCheck
      </Link>
    </div>
  );
}
