// Common plan categories, most popular first. People can also type their own.
export const activityCategories: readonly string[] = [
  'Drinks', 'Dinner', 'Brunch', 'Coffee', 'Lunch', 'Movie', 'Hike', 'Game night', 'Concert', 'Workout',
  'Breakfast', 'Dessert', 'Picnic', 'Beach day', 'Tennis', 'Pickleball', 'Basketball', 'Run', 'Board games', 'Karaoke',
  'Live music', 'Comedy show', 'Sports game', 'Museum', 'Bowling', 'Arcade', 'Shopping', 'Study session', 'Road trip', 'House party',
];

// Explore's filter groups. Each one covers several of the categories above, and anything
// not listed here (including categories people type themselves) falls under "Other".
export const OTHER_GROUP = 'Other';
export const categoryGroups: Readonly<Record<string, readonly string[]>> = {
  'Drinks': ['Drinks'],
  'Dinner': ['Dinner'],
  'Brunch & breakfast': ['Brunch', 'Breakfast'],
  'Lunch': ['Lunch'],
  'Coffee & treats': ['Coffee', 'Dessert'],
  'Shows & culture': ['Movie', 'Concert', 'Live music', 'Comedy show', 'Museum'],
  'Outdoors': ['Hike', 'Picnic', 'Beach day', 'Run', 'Road trip'],
  'Sports & fitness': ['Workout', 'Tennis', 'Pickleball', 'Basketball', 'Sports game'],
  'Games': ['Game night', 'Board games', 'Bowling', 'Arcade'],
  'Parties & karaoke': ['House party', 'Karaoke'],
};
export const exploreGroups: readonly string[] = [...Object.keys(categoryGroups), OTHER_GROUP];

export function groupOfCategory(category: string) {
  const group = Object.keys(categoryGroups).find(name => categoryGroups[name].includes(category));
  return group ?? OTHER_GROUP;
}
