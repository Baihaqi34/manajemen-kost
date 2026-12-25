import { faKey } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";

export function Brand({ name }: { name: string }) {
  return (
    <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5 font-display text-2xl font-bold focus-visible:outline-current">
      <FontAwesomeIcon icon={faKey} className="text-xl text-tembok" /><span className="truncate">{name}</span>
    </Link>
  );
}
