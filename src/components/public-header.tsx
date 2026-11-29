import { Link } from "@tanstack/react-router";
import { Logo } from "./brand";

export function PublicHeader() {
  return (
    <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-8">
      <Logo />
      <nav className="flex items-center gap-1 text-sm">
        <Link to="/verify" className="btn btn-ghost btn-sm">
          Verify
        </Link>
        <Link to="/institution/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">
          Institutions
        </Link>
        <Link to="/student/login" className="btn btn-outline btn-sm">
          Student
        </Link>
      </nav>
    </header>
  );
}
