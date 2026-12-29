import React from 'react';
import { Award, Compass, Crown, Flame, Shield, Sparkles, Swords } from 'lucide-react';
import { getRankForXp } from '../../utils/xp';

export const RankBadge: React.FC<{ xp: number; size?: 'sm' | 'md' | 'lg' }> = ({
  xp,
  size = 'md',
}) => {
  const rank = getRankForXp(xp);
  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 22 : 16;

  const Icon =
    rank.badgeIcon === 'Compass'
      ? Compass
      : rank.badgeIcon === 'Flame'
        ? Flame
        : rank.badgeIcon === 'Swords'
          ? Swords
          : rank.badgeIcon === 'Crown'
            ? Crown
            : rank.badgeIcon === 'Award'
              ? Award
              : rank.badgeIcon === 'Sparkles'
                ? Sparkles
                : Shield;

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wide"
      style={{
        borderColor: `${rank.color}55`,
        backgroundColor: `${rank.color}18`,
        color: rank.color,
      }}
      title={rank.description}
    >
      <Icon size={iconSize} />
      <span>{rank.name}</span>
    </span>
  );
};
