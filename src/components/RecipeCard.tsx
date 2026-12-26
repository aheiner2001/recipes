import React from 'react';
import { Recipe } from '../types/recipe';
import { Clock, Users, Heart, ExternalLink, Globe } from 'lucide-react';

interface RecipeCardProps {
  recipe: Recipe;
  onSelect: (recipe: Recipe) => void;
  onToggleFavorite: (e: React.MouseEvent, recipe: Recipe) => void;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  onSelect,
  onToggleFavorite,
}) => {
  const getCategoryBadgeClass = (category: Recipe['category']) => {
    switch (category) {
      case 'Dinners':
        return 'bg-terracotta-100 text-terracotta-700 border-terracotta-200';
      case 'Baking & Desserts':
        return 'bg-sunflower-100 text-sunflower-700 border-sunflower-200';
      case 'Soups & Salads':
        return 'bg-sage-100 text-sage-700 border-sage-200';
      case 'Breakfast':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'Family Favorites':
        return 'bg-berry-100 text-berry-700 border-berry-200';
      default:
        return 'bg-warmgray-100 text-warmgray-700 border-warmgray-200';
    }
  };

  const isLinkRecipe = recipe.sourceType === 'url' && !!recipe.sourceUrl;

  const handleCardClick = (e: React.MouseEvent) => {
    // Open detail modal which shows full preview and direct launch button
    onSelect(recipe);
  };

  const handleDirectLinkClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (recipe.sourceUrl) {
      window.open(recipe.sourceUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className="group relative bg-white rounded-3xl border border-warmgray-200/80 shadow-soft hover:shadow-lift transition-smooth cursor-pointer overflow-hidden flex flex-col flex-1"
    >
      {/* Recipe Photo / Fallback banner */}
      <div className="relative aspect-4/3 w-full bg-cream-200 overflow-hidden">
        {recipe.imageUrl ? (
          <img
            src={recipe.imageUrl}
            alt={recipe.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-smooth duration-300"
            loading="lazy"
          />
        ) : isLinkRecipe ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-cream-100 to-terracotta-100/70">
            <Globe className="w-12 h-12 text-terracotta-500 mb-2" />
            <span className="text-xs font-semibold text-terracotta-800">
              {recipe.contributorName || 'Website Bookmark'}
            </span>
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-cream-100 to-cream-200">
            <span className="text-4xl mb-2 select-none">🍳</span>
            <span className="text-xs font-serif italic text-warmgray-500">
              {recipe.contributorName ? `${recipe.contributorName}'s Recipe` : 'Family Classic'}
            </span>
          </div>
        )}

        {/* Favorite Heart Button */}
        <button
          onClick={(e) => onToggleFavorite(e, recipe)}
          className={`absolute top-3 right-3 p-2.5 rounded-full backdrop-blur-md shadow-soft transition-smooth z-10 ${
            recipe.isFavorite
              ? 'bg-berry-500 text-white scale-110'
              : 'bg-white/80 text-warmgray-600 hover:text-berry-500 hover:bg-white'
          }`}
          title={recipe.isFavorite ? 'In Favorites' : 'Add to Favorites'}
        >
          <Heart className={`w-4 h-4 ${recipe.isFavorite ? 'fill-current' : ''}`} />
        </button>

        {/* Category Pill Tag */}
        <div className="absolute bottom-3 left-3">
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border shadow-sm ${getCategoryBadgeClass(
              recipe.category
            )}`}
          >
            {recipe.category}
          </span>
        </div>

        {/* Direct Link Tag if web bookmark */}
        {isLinkRecipe && (
          <div className="absolute top-3 left-3">
            <button
              onClick={handleDirectLinkClick}
              className="px-2.5 py-1.5 rounded-full text-xs font-semibold bg-terracotta-600/90 hover:bg-terracotta-700 text-white backdrop-blur-sm flex items-center space-x-1.5 shadow-soft transition-smooth"
              title="Open website directly"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Visit Site</span>
            </button>
          </div>
        )}
      </div>

      {/* Card Content Body */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
        <div className="space-y-1.5">
          <h3 className="font-serif font-bold text-lg text-warmgray-900 group-hover:text-terracotta-600 transition-smooth line-clamp-1">
            {recipe.title}
          </h3>
          {recipe.subtitle && (
            <p className="text-xs text-warmgray-600 line-clamp-2 leading-relaxed">
              {recipe.subtitle}
            </p>
          )}
        </div>

        {/* Family Story snippet if available */}
        {recipe.storyNote && (
          <div className="text-xs italic text-amber-800 bg-amber-50/60 border border-amber-200/50 p-2 rounded-xl line-clamp-2">
            "{recipe.storyNote}"
          </div>
        )}

        {/* Optional Meal Review pills (Ease, Price, Time) */}
        {recipe.review && (
          <div className="flex flex-wrap gap-1.5">
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sage-100 text-sage-800 border border-sage-200">
              {recipe.review.ease >= 4 ? 'Easy' : recipe.review.ease <= 2 ? 'Effortful' : 'Medium'} {recipe.review.ease}/5
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
              {recipe.review.price >= 4 ? 'Cheap' : recipe.review.price <= 2 ? 'Splurge' : 'Moderate'} {recipe.review.price}/5
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-terracotta-100 text-terracotta-800 border border-terracotta-200">
              {recipe.review.time >= 4 ? 'Quick' : recipe.review.time <= 2 ? 'Takes Time' : 'Avg Time'} {recipe.review.time}/5
            </span>
          </div>
        )}

        {/* Meta Stats row */}
        <div className="pt-3 border-t border-warmgray-100 flex items-center justify-between text-xs text-warmgray-500 font-medium">
          <div className="flex items-center space-x-3">
            {(recipe.prepTime || recipe.cookTime) && (
              <span className="flex items-center space-x-1">
                <Clock className="w-3.5 h-3.5 text-terracotta-500" />
                <span>{recipe.cookTime || recipe.prepTime}</span>
              </span>
            )}
            {recipe.servings && (
              <span className="flex items-center space-x-1">
                <Users className="w-3.5 h-3.5 text-sage-600" />
                <span>{recipe.servings}</span>
              </span>
            )}
            {isLinkRecipe && !recipe.prepTime && (
              <span className="text-terracotta-600 font-medium flex items-center space-x-1">
                <Globe className="w-3.5 h-3.5" />
                <span>Online Recipe</span>
              </span>
            )}
          </div>

          {recipe.contributorName && (
            <span className="text-warmgray-600 italic">
              {recipe.contributorName}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
