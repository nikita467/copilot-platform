import { getInitials } from "@/components/shared/user-avatar/get-initials";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

type UserAvatarProps = {
  name: string;
  size?: "sm" | "default" | "lg";
};

/**
 * Аватар с инициалами. Инициалы скрыты от скринридера, вместо них он читает полное имя.
 * Цвета secondary: эта пара проверена на контраст 4.5:1.
 */
export function UserAvatar({ name, size = "default" }: UserAvatarProps) {
  return (
    <Avatar size={size} title={name}>
      <AvatarFallback aria-hidden className="bg-secondary font-medium text-secondary-foreground">
        {getInitials(name)}
      </AvatarFallback>
      <span className="sr-only">{name}</span>
    </Avatar>
  );
}
