import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function CoderAvatar({ name, url, className }: {
  name: string;
  url?: string | null;
  className?: string;
}) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <Avatar aria-hidden="true" className={className}>
      {url && <AvatarImage src={url} alt="" className="object-cover" />}
      <AvatarFallback>{initials || "?"}</AvatarFallback>
    </Avatar>
  );
}
