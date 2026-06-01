import { KapsulIcons as Icons } from '../icons.jsx';

const MAP = {
  'book-open': Icons.Book,
  compass: Icons.Brain,
  dumbbell: Icons.Bolt,
  'check-circle': Icons.Check,
  repeat: Icons.Clock,
  zap: Icons.Bolt,
  list: Icons.List,
  bookmark: Icons.Book,
  'help-circle': Icons.Brain,
  link: Icons.Globe,
  'chevron-up': Icons.Chevron,
  'chevron-down': Icons.Chevron,
  'file-plus': Icons.Plus,
  'file-check': Icons.Check,
  layers: Icons.Database,
  eye: Icons.Sparkle,
  lightbulb: Icons.Sparkle,
  'arrow-right': Icons.Arrow,
  'arrow-up': Icons.Send,
  send: Icons.Send,
  star: Icons.Sparkle,
  check: Icons.Check,
  x: Icons.Plus,
  paperclip: Icons.Upload,
  search: Icons.Globe,
  bell: Icons.Bell,
  sparkles: Icons.Sparkle,
  plus: Icons.Plus,
  'git-fork': Icons.Sparkle,
  'panel-right': Icons.File,
  'mouse-pointer-click': Icons.Sparkle,
  'repeat-2': Icons.Clock,
  'alert-circle': Icons.Bolt,
  'flip-horizontal-2': Icons.Chevron,
};

export function StudentChatIcon({ name, size = 14, color = 'currentColor', style = {} }) {
  const Comp = MAP[name] || Icons.Sparkle;
  const rotate = name === 'chevron-up' ? -90 : name === 'chevron-down' ? 90 : 0;
  return (
    <Comp
      size={size}
      style={{
        color,
        flexShrink: 0,
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
        ...style,
      }}
    />
  );
}
