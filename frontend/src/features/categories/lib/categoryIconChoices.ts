/**
 * Ícones que o admin pode escolher para uma categoria padrão. Todos precisam existir no mapa de
 * `components/CategoryIcon.tsx`: um nome que o mapa não conhece vira texto ("star") no lugar do desenho
 * (o teste `CategoryIcon.test.tsx` garante que cada um desta lista desenha um SVG).
 */
export const CATEGORY_ICON_CHOICES = [
  'utensils', 'car', 'heart-pulse', 'house', 'graduation-cap',
  'gamepad-2', 'shirt', 'monitor', 'ellipsis', 'briefcase',
  'laptop', 'trending-up', 'star', 'shopping-cart', 'music',
  'plane', 'coffee', 'dumbbell', 'pet', 'gift', 'undo-2',
] as const
