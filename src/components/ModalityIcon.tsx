import {
  Bike,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Shield,
  Trophy,
  Waves,
} from 'lucide-react';
import type { ModalityIconKey } from '../types';

interface ModalityIconProps {
  icon: ModalityIconKey;
  className?: string;
  style?: React.CSSProperties;
}

export function ModalityIcon({ icon, className = 'w-4 h-4', style }: ModalityIconProps) {
  switch (icon) {
    case 'martial':
      return <Shield className={className} style={style} />;
    case 'dumbbell':
      return <Dumbbell className={className} style={style} />;
    case 'run':
      return <Footprints className={className} style={style} />;
    case 'bike':
      return <Bike className={className} style={style} />;
    case 'swim':
      return <Waves className={className} style={style} />;
    case 'flame':
      return <Flame className={className} style={style} />;
    case 'heart':
      return <Heart className={className} style={style} />;
    case 'trophy':
    default:
      return <Trophy className={className} style={style} />;
  }
}
