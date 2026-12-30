const FOOD_IMAGE_BY_KEYWORD: Array<[RegExp, string]> = [
  [/biryani|pulao|rice/i, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80'],
  [/pizza/i, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80'],
  [/burger/i, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80'],
  [/dosa|uttapam/i, 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80'],
  [/idli|vada/i, 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80'],
  [/sandwich|toast|panini/i, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80'],
  [/wrap|roll|frankie/i, 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80'],
  [/fries|chips|wedges/i, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80'],
  [/pasta|spaghetti|penne/i, 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=80'],
  [/noodle|maggi|ramen/i, 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80'],
  [/coffee|latte|cappuccino|espresso|mocha|americano|cold brew/i, 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80'],
  [/tea|chai|matcha/i, 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=800&q=80'],
  [/juice|smoothie|shake|lassi|lemonade|cooler/i, 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=800&q=80'],
  [/cake|brownie|pastry|dessert|cookie|muffin|waffle|ice cream/i, 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80'],
  [/salad|bowl/i, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80'],
];

export const DEFAULT_FOOD_IMAGE =
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80';

/**
 * Returns the item's saved MongoDB imageUrl first; falls back to a distinct,
 * realistic food photograph matched by item name or category.
 */
export function resolveFoodImage(
  imageUrl: string | undefined,
  name: string,
  categoryName?: string
): string {
  if (imageUrl && imageUrl.trim()) return imageUrl.trim();
  const haystack = `${name} ${categoryName || ''}`;
  const match = FOOD_IMAGE_BY_KEYWORD.find(([pattern]) => pattern.test(haystack));
  return match ? match[1] : DEFAULT_FOOD_IMAGE;
}
