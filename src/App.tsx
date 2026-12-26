import React, { useState, useEffect } from 'react';
import { Recipe, RECIPE_CATEGORIES } from './types/recipe';
import { subscribeToRecipes, toggleFavorite, deleteRecipe, createRecipe } from './services/recipeService';
import { INITIAL_SAMPLE_RECIPES } from './data/sampleRecipes';
import { RecipeCard } from './components/RecipeCard';
import { RecipeModal } from './components/RecipeModal';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import {
  Plus,
  Search,
  BookOpen,
  Heart,
  Sparkles,
  Utensils,
  Share2,
  ChefHat
} from 'lucide-react';

export function App() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Recipes');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'cheap-easy' | 'quick' | 'takes-time'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  // Modals state
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [viewingRecipe, setViewingRecipe] = useState<Recipe | null>(null);

  // Realtime subscription to Firebase Firestore
  useEffect(() => {
    let hasSeeded = false;
    const unsubscribe = subscribeToRecipes(async (items) => {
      // If the database is completely empty on initial fetch, seed with starter recipes
      if (items.length === 0 && !hasSeeded) {
        hasSeeded = true;
        try {
          for (const sample of INITIAL_SAMPLE_RECIPES) {
            await createRecipe(sample);
          }
        } catch (e) {
          console.warn('Could not auto-seed sample recipes:', e);
        }
      }
      setRecipes(items);
      setLoading(false);
    });

    // Teardown listener to prevent leaks
    return () => unsubscribe();
  }, []);

  // Handle open editor
  const handleEditRecipe = (recipeToEdit: Recipe) => {
    setViewingRecipe(null);
    setEditingRecipe(recipeToEdit);
    setIsAddEditModalOpen(true);
  };

  // Handle delete
  const handleDeleteRecipe = async (id: string) => {
    try {
      await deleteRecipe(id);
      setViewingRecipe(null);
    } catch (e) {
      console.error('Delete error:', e);
    }
  };

  // Filter recipes
  const filteredRecipes = recipes.filter((r) => {
    if (onlyFavorites && !r.isFavorite) return false;

    if (selectedCategory === 'Family Favorites' && !r.isFavorite) {
      return false;
    } else if (selectedCategory !== 'All Recipes' && selectedCategory !== 'Family Favorites') {
      if (r.category !== selectedCategory) return false;
    }

    if (reviewFilter === 'cheap-easy') {
      if (!r.review || r.review.ease < 4 || r.review.price < 4) return false;
    } else if (reviewFilter === 'quick') {
      if (!r.review || r.review.time < 4) return false;
    } else if (reviewFilter === 'takes-time') {
      if (!r.review || r.review.time > 2) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const inTitle = r.title.toLowerCase().includes(q);
      const inSubtitle = r.subtitle?.toLowerCase().includes(q);
      const inContributor = r.contributorName?.toLowerCase().includes(q);
      const inStory = r.storyNote?.toLowerCase().includes(q);
      const inIngredients = r.ingredients.some((ing) => ing.toLowerCase().includes(q));

      return inTitle || inSubtitle || inContributor || inStory || inIngredients;
    }

    return true;
  });

  return (
    <div className="min-h-screen bg-cream-50 text-warmgray-900 flex flex-col selection:bg-terracotta-200 selection:text-terracotta-700">
      {/* Top Welcome Ribbon */}
      <div className="bg-terracotta-500 text-cream-50 text-xs py-2 px-4 text-center font-medium shadow-sm flex items-center justify-center space-x-2">
        <Sparkles className="w-3.5 h-3.5" />
        <span>Welcome to The Goodman Family Cookbook • Made with love for family gatherings & treasured recipes</span>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-30 bg-cream-50/95 backdrop-blur-md border-b border-warmgray-200/80 shadow-soft">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          {/* Logo & Branding */}
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-terracotta-400 to-terracotta-600 text-white flex items-center justify-center shadow-card shrink-0">
              <ChefHat className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-warmgray-900 tracking-tight">
                The Goodman Cookbook
              </h1>
              <p className="text-xs sm:text-sm text-warmgray-500 font-medium">
                Our collected kitchen favorites, notes & family traditions
              </p>
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className="flex items-center space-x-3 self-stretch md:self-auto">
            {/* Search Box */}
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-warmgray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search ingredients, names..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-2xl bg-white border border-warmgray-200 text-xs sm:text-sm text-warmgray-800 placeholder-warmgray-400 focus:outline-none focus:ring-2 focus:ring-terracotta-400 shadow-soft"
              />
            </div>

            {/* Add Recipe Button (Big & Obvious for Parents) */}
            <button
              onClick={() => {
                setEditingRecipe(null);
                setIsAddEditModalOpen(true);
              }}
              className="px-5 py-2.5 rounded-2xl bg-terracotta-500 hover:bg-terracotta-600 active:scale-95 text-white font-semibold text-sm sm:text-base flex items-center space-x-2 shadow-card hover:shadow-lift transition-smooth shrink-0"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>Add Recipe</span>
            </button>
          </div>
        </div>

        {/* Categories Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 pt-1 overflow-x-auto scrollbar-none flex items-center space-x-2">
          {RECIPE_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat && !onlyFavorites;
            return (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setOnlyFavorites(false);
                }}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-smooth shrink-0 ${
                  isActive
                    ? 'bg-terracotta-500 text-white shadow-soft'
                    : 'bg-white hover:bg-cream-200/70 text-warmgray-700 border border-warmgray-200/70'
                }`}
              >
                {cat}
              </button>
            );
          })}

          <div className="h-6 w-px bg-warmgray-200 shrink-0 mx-1" />

          {/* Optional Meal Review Filters */}
          {[
            { id: 'cheap-easy', label: 'Cheap & Easy' },
            { id: 'quick', label: 'Quick' },
            { id: 'takes-time', label: 'Takes Time' },
          ].map((f) => {
            const active = reviewFilter === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setReviewFilter(active ? 'all' : (f.id as typeof reviewFilter))}
                className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-smooth shrink-0 ${
                  active
                    ? 'bg-sage-600 text-white shadow-soft'
                    : 'bg-white hover:bg-cream-200/70 text-warmgray-700 border border-warmgray-200/70'
                }`}
              >
                {f.label}
              </button>
            );
          })}

          <div className="h-6 w-px bg-warmgray-200 shrink-0 mx-1" />

          {/* Quick Favorites Pill */}
          <button
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-smooth shrink-0 flex items-center space-x-1.5 ${
              onlyFavorites
                ? 'bg-berry-500 text-white shadow-soft'
                : 'bg-white hover:bg-berry-50 text-berry-700 border border-berry-200'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            <span>Favorites ({recipes.filter((r) => r.isFavorite).length})</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Banner Card / Helpful Tip for In-Laws */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-cream-200/90 via-amber-100/60 to-terracotta-100/70 border border-warmgray-200/80 p-6 sm:p-8 shadow-soft">
          <div className="max-w-2xl space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-terracotta-100 text-terracotta-700 font-bold text-xs uppercase tracking-wider">
              Family Cookbook Tips
            </span>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-warmgray-900">
              Capture your family recipes anytime, anywhere.
            </h2>
            <p className="text-sm text-warmgray-700 leading-relaxed">
              Snap photos of handwritten index cards or dinner plates, paste a website link to copy your favorite online dishes, or type in family secrets. No passwords or accounts needed!
            </p>
          </div>
        </div>

        {/* Recipe Grid or Empty State */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <div className="w-10 h-10 border-4 border-terracotta-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-warmgray-500 font-medium">Opening the Goodman cookbook...</p>
          </div>
        ) : filteredRecipes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRecipes.map((recipe) => (
              <RecipeCard
                key={recipe.id || recipe.title}
                recipe={recipe}
                onSelect={(selected) => setViewingRecipe(selected)}
                onToggleFavorite={(e, r) => {
                  e.stopPropagation();
                  toggleFavorite(r);
                }}
              />
            ))}
          </div>
        ) : (
          <div className="py-16 px-6 text-center bg-white rounded-3xl border border-warmgray-200/70 shadow-soft max-w-md mx-auto space-y-4">
            <div className="w-16 h-16 rounded-full bg-cream-200 text-warmgray-400 mx-auto flex items-center justify-center text-3xl">
              🍳
            </div>
            <h3 className="font-serif text-xl font-bold text-warmgray-800">
              No recipes found
            </h3>
            <p className="text-xs text-warmgray-500">
              {searchQuery
                ? `No recipes match "${searchQuery}". Try a different keyword or clear your filter.`
                : 'No recipes in this section yet. Tap "Add Recipe" to start!'}
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All Recipes');
                setOnlyFavorites(false);
              }}
              className="px-4 py-2 bg-cream-200 hover:bg-cream-300 text-warmgray-800 rounded-xl text-xs font-semibold transition-smooth"
            >
              Show all recipes
            </button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-warmgray-200 bg-cream-100/60 py-6 text-center text-xs text-warmgray-500">
        <p className="font-medium text-warmgray-700">
          The Goodman Family Cookbook • Preserved forever with love
        </p>
        <p className="mt-1 text-warmgray-400">
          Designed for easy family cooking & cherished gatherings
        </p>
      </footer>

      {/* Detail Modal */}
      {viewingRecipe && (
        <RecipeDetailModal
          recipe={viewingRecipe}
          onClose={() => setViewingRecipe(null)}
          onEdit={handleEditRecipe}
          onDelete={handleDeleteRecipe}
        />
      )}

      {/* Add / Edit Recipe Modal */}
      {isAddEditModalOpen && (
        <RecipeModal
          recipe={editingRecipe}
          onClose={() => {
            setIsAddEditModalOpen(false);
            setEditingRecipe(null);
          }}
          onSaved={() => {
            // Updated via Firestore realtime onSnapshot automatically
          }}
        />
      )}
    </div>
  );
}

export default App;
