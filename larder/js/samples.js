// Two starter recipes so the app isn't empty on first launch. Delete them any time.
export function sampleRecipes() {
  const now = Date.now();
  return [
    {
      title: 'Lemony White Bean & Tomato Pasta',
      description: 'A 25-minute pantry dinner: blistered cherry tomatoes, creamy white beans and plenty of lemon.',
      servings: 4, prepMin: 10, cookMin: 15, tags: ['Dinner', 'Vegetarian', 'Quick'],
      createdAt: now - 1000,
      ingredients: [
        '12 oz short pasta, such as orecchiette or penne',
        '3 tbsp olive oil',
        '4 cloves garlic, thinly sliced',
        '1 pint cherry tomatoes',
        '1 (15 oz) can cannellini beans, drained and rinsed',
        '1/4 tsp red pepper flakes',
        '1 lemon, zested and juiced',
        '2 cups baby spinach',
        '1/2 cup grated parmesan, plus more for serving',
        '1 tsp kosher salt',
      ],
      steps: [
        'Bring a large pot of salted water to a boil. Cook the pasta until al dente, about 10 minutes. Save 1 cup of the pasta water, then drain.',
        'Meanwhile, warm the olive oil in a large skillet over medium heat. Add the garlic and red pepper flakes and cook for 1 minute, until fragrant.',
        'Add the cherry tomatoes and salt. Cook, shaking the pan, for 6 minutes, until the tomatoes blister and start to burst.',
        'Stir in the cannellini beans and lightly crush a few with a spoon. Cook for 2 minutes.',
        'Add the pasta, spinach, lemon zest, lemon juice, parmesan and a splash of pasta water. Toss until glossy and the spinach wilts.',
        'Taste, adjust with salt and more lemon, and serve with extra parmesan.',
      ],
      notes: 'Swap the spinach for kale or rocket. Chickpeas work in place of the beans.',
    },
    {
      title: 'Sheet-Pan Chicken with Potatoes & Herbs',
      description: 'Crispy-skinned chicken thighs roasted on a bed of potatoes and red onion. One tray, minimal washing up.',
      servings: 4, prepMin: 15, cookMin: 40, tags: ['Dinner', 'One-pan'],
      createdAt: now - 2000,
      ingredients: [
        '8 bone-in chicken thighs',
        '1 1/2 lb baby potatoes, halved',
        '2 red onions, cut into wedges',
        '4 tbsp olive oil',
        '1 tbsp smoked paprika',
        '2 tsp dried oregano',
        '1 1/2 tsp kosher salt',
        '1/2 tsp black pepper',
        '1 lemon, cut into wedges',
        '1 small bunch parsley, chopped',
      ],
      steps: [
        'Heat the oven to 425°F (220°C).',
        'On a large sheet pan, toss the potatoes and onions with 2 tbsp of the olive oil and half the salt. Spread out in an even layer.',
        'Rub the chicken with the remaining oil, the paprika, oregano, pepper and the rest of the salt. Nestle the thighs skin-side up among the potatoes, along with the lemon wedges.',
        'Roast for 40 minutes, until the chicken skin is deep golden and the potatoes are tender.',
        'Rest for 5 minutes, scatter with parsley, and squeeze the roasted lemon over everything before serving.',
      ],
      notes: '',
    },
  ];
}
