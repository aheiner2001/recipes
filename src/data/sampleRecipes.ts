import { Recipe } from '../types/recipe';

export const INITIAL_SAMPLE_RECIPES: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: "Grandma Goodman's Cinnamon Streusel Coffee Cake",
    subtitle: "A holiday morning tradition with extra brown butter crumb",
    category: "Baking & Desserts",
    prepTime: "20 min",
    cookTime: "40 min",
    servings: "10-12 servings",
    sourceType: "manual",
    imageUrl: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1000&q=80",
    storyNote: "Grandma Goodman baked this every Christmas morning and Sunday breakfast. Always double the cinnamon-nutmeg topping!",
    contributorName: "Grandma Goodman",
    isFavorite: true,
    ingredients: [
      "2 cups all-purpose flour",
      "1 cup granulated sugar",
      "1/2 cup salted butter, softened",
      "2 large eggs, room temperature",
      "1 tsp pure vanilla extract",
      "1 cup sour cream or whole milk yogurt",
      "1 tsp baking powder & 1/2 tsp baking soda",
      "For Streusel: 1 cup brown sugar, 2 tbsp ground cinnamon, 1/3 cup melted butter, 1/2 cup chopped pecans (optional)"
    ],
    instructions: [
      "Preheat oven to 350°F (175°C). Grease a 9x13 inch baking dish.",
      "In a medium bowl, mix streusel ingredients (brown sugar, cinnamon, melted butter, pecans) until sandy and clumpy. Set aside.",
      "Cream softened butter and sugar together until light and fluffy (approx 3 minutes). Beat in eggs one at a time, followed by vanilla.",
      "Whisk dry ingredients in a separate bowl. Alternate adding flour mixture and sour cream into the butter batter until just combined.",
      "Spread half the batter into the dish, sprinkle half the streusel, spread the remaining batter gently on top, and scatter remaining streusel over everything.",
      "Bake for 38-42 minutes until a toothpick inserted in center comes out clean. Serve warm with coffee or cider!"
    ]
  },
  {
    title: "Sunday Roast Pot Roast with Carrots & Potatoes",
    subtitle: "Melt-in-your-mouth chuck roast slow simmered with fresh herbs",
    category: "Dinners",
    prepTime: "25 min",
    cookTime: "3.5 hrs",
    servings: "6-8 servings",
    sourceType: "manual",
    imageUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1000&q=80",
    storyNote: "The Sunday dinner staple that fills the entire home with warmth. Perfect with warm dinner rolls for dipping.",
    contributorName: "Mom & Dad",
    isFavorite: true,
    ingredients: [
      "3.5 - 4 lb beef chuck roast (well-marbled)",
      "2 tbsp olive oil & 2 tbsp butter",
      "2 large yellow onions, thick wedges",
      "6 large carrots, peeled and cut into 2-inch chunks",
      "1.5 lbs baby yellow or red potatoes, halved",
      "4 cloves garlic, smashed",
      "2.5 cups rich beef bone broth",
      "1 tbsp Worcestershire sauce",
      "Fresh thyme & rosemary sprigs, salt, freshly cracked pepper"
    ],
    instructions: [
      "Pat roast completely dry with paper towels. Season generously with kosher salt and black pepper on all sides.",
      "Heat olive oil in a heavy Dutch oven over medium-high heat. Sear meat on all sides until deeply browned (about 4 minutes per side). Transfer to a plate.",
      "Add onion wedges and garlic to pot; sauté for 3 minutes until fragrant. Pour in beef broth and Worcestershire sauce, scraping up the browned bits on the bottom.",
      "Nestle roast back into pot. Lay fresh thyme and rosemary on top. Bring to a simmer, then cover tightly with lid.",
      "Transfer to 300°F (150°C) oven for 2 hours. Then gently nestle potatoes and carrots around the roast. Cover and return to oven for another 1 to 1.5 hours until meat easily shreds with a fork.",
      "Skim fat, taste broth, and ladle pan juices over meat and veggies. Serve hot!"
    ]
  },
  {
    title: "Golden Creamy Tomato Basil Soup",
    subtitle: "Roasted tomatoes, sweet cream, garlic, and freshly picked garden basil",
    category: "Soups & Salads",
    prepTime: "15 min",
    cookTime: "30 min",
    servings: "4-6 servings",
    sourceType: "manual",
    imageUrl: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=1000&q=80",
    storyNote: "Best made in late summer when the garden tomatoes are sweet and basil is overflowing.",
    contributorName: "The Goodmans",
    isFavorite: false,
    ingredients: [
      "2 cans (28 oz each) whole San Marzano tomatoes",
      "1 medium yellow onion, diced",
      "4 cloves garlic, minced",
      "2 tbsp olive oil and 2 tbsp butter",
      "2 cups vegetable or chicken stock",
      "1/2 cup heavy cream",
      "1/4 cup chopped fresh basil leaves",
      "1/2 tsp dried oregano, 1 tsp salt, 1/4 tsp crushed red pepper flakes"
    ],
    instructions: [
      "Melt butter with olive oil in a Dutch oven over medium heat. Sauté diced onion for 6 minutes until soft and translucent.",
      "Add minced garlic and crushed pepper flakes; cook for 1 minute until fragrant.",
      "Add canned tomatoes with juices and stock. Bring to a gentle boil, then turn down heat to low, cover, and simmer for 25 minutes.",
      "Stir in fresh basil. Use an immersion blender to puree soup until silky smooth.",
      "Stir in heavy cream and season with salt and pepper to taste. Serve with crispy grilled cheese sandwiches for the ultimate comfort meal."
    ]
  }
];
