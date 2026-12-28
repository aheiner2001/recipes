import React from 'react';
import { Recipe } from '../types/recipe';
import { recipeContent } from '../services/recipeContent';
import { getRecipeEmoji } from '../services/recipeService';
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
 return 'bg-[#07263c]/20 text-[#07263c] border-[#07263c]';
 case 'Baking & Desserts':
 return 'bg-sunflower-100 text-sunflower-700 border-sunflower-200';
 case 'Soups & Salads':
 return 'bg-[#becfd7]/25 text-[#07263c] border-[#07263c]';
 case 'Breakfast':
 return 'bg-[#becfd7]/40 text-[#07263c] border-[#07263c]';
 case 'Family Favorites':
 return 'bg-[#07263c]/20 text-[#07263c] border-[#07263c]';
 default:
 return 'bg-[#ffffff] text-[#07263c] border-[#07263c]';
 }
 };

 const isLinkRecipe = recipe.sourceType === 'url' && !!recipe.sourceUrl;
 const content = recipeContent(recipe);
 const cover = recipe.imageUrl || recipe.recipeCardImageUrl;
 const coverIsCard = !recipe.imageUrl || (recipe.sourceType === 'photo_note' && !recipe.recipeCardImageUrl);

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
 className="group relative bg-[#f9f6f0] rounded-xl border border-[#d6d7d8] shadow-sm hover:shadow-md hover:border-[#1b4332] transition-smooth cursor-pointer overflow-hidden flex flex-col flex-1"
 >
 {/* Recipe Photo / Fallback banner */}
 <div className="relative aspect-[16/9] sm:aspect-[4/3] w-full bg-[#becfd7]/30 overflow-hidden">
 {cover ? (
 <img
 src={cover}
 alt={recipe.title}
 className={`w-full h-full ${coverIsCard ? "object-contain bg-white" : "object-cover group-hover:scale-105 transition-smooth duration-300"}`}
 loading="lazy"
 />
 ) : (
 <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#f9f6f0] to-[#becfd7]/40">
 <span className="text-5xl mb-1 select-none">{getRecipeEmoji(recipe)}</span>
 {recipe.contributorName && (
 <span className="text-xs font-serif italic text-[#07263c]/70">
 Shared by {recipe.contributorName}
 </span>
 )}
 </div>
 )}

 {/* Favorite Heart Button */}
 <button
 onClick={(e) => onToggleFavorite(e, recipe)}
 className={`absolute top-3 right-3 p-2.5 rounded-full backdrop-blur-md transition-smooth z-10 ${
 recipe.isFavorite
 ? 'bg-[#07263c] text-white scale-110'
 : 'bg-white/80 text-[#07263c]/80 hover:text-[#07263c] hover:bg-white'
 }`}
 title={recipe.isFavorite ? 'In Favorites' : 'Add to Favorites'}
 >
 <Heart className={`w-4 h-4 ${recipe.isFavorite ? 'fill-current' : ''}`} />
 </button>

 {/* Category Pill Tag */}
 <div className="absolute bottom-3 left-3">
 <span className="px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-white/95 text-[#07263c] border border-[#d6d7d8] shadow-sm">
 {recipe.category}
 </span>
 </div>

 {/* Direct Link Tag if web bookmark */}
 {isLinkRecipe && (
 <div className="absolute top-3 left-3">
 <button
 onClick={handleDirectLinkClick}
 className="px-2.5 py-1.5 rounded-full text-xs font-semibold bg-[#07263c] hover:bg-[#0b3959] text-white backdrop-blur-sm flex items-center space-x-1.5 transition-smooth"
 title="Open website directly"
 >
 <ExternalLink className="w-3.5 h-3.5" />
 <span>Visit Site</span>
 </button>
 </div>
 )}
 </div>

 {/* Card Content Body */}
 <div className="p-3.5 sm:p-5 flex-1 flex flex-col gap-2 sm:gap-3">
 <div className="space-y-1">
 <h3 className="font-serif font-bold text-base sm:text-lg text-[#07263c] group-hover:text-[#07263c] transition-smooth line-clamp-1">
 <button type="button" className="text-left focus-visible:underline" onClick={(event) => { event.stopPropagation(); onSelect(recipe); }}>{recipe.title}</button>
 </h3>
 {recipe.subtitle && (
 <p className="text-xs text-[#07263c]/80 line-clamp-2 leading-relaxed">
 {recipe.subtitle}
 </p>
 )}
 </div>

 {!content.complete && (!isLinkRecipe || content.hasText) && (
   <span className="self-start rounded-full px-2 py-1 text-xs font-semibold text-[#8b3b24] bg-[#f9f6f0] border border-[#c85a3a]/40">
     {recipe.sourceType === 'photo_note' ? 'Photo only' : 'Missing recipe details'}
   </span>
 )}

 {/* Family Story snippet if available */}
 {recipe.storyNote && (
 <div className="text-xs italic text-[#07263c] bg-white border border-[#d6d7d8] border-l-4 border-l-[#c85a3a] px-3 py-2 rounded-xl">
 <p className="line-clamp-2 leading-relaxed">{recipe.storyNote}</p>
 </div>
 )}

        {/* Optional Meal Review pills (Ease, Price, Time) */}
        {recipe.review && (
          <div className="flex flex-wrap gap-1.5">
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#1b4332]/10 text-[#1b4332] border border-[#1b4332]/25">
              {recipe.review.ease >= 4 ? 'Easy' : recipe.review.ease <= 2 ? 'Effortful' : 'Medium'} {recipe.review.ease}/5
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
              {recipe.review.price >= 4 ? 'Cheap' : recipe.review.price <= 2 ? 'Splurge' : 'Moderate'} {recipe.review.price}/5
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#c85a3a]/10 text-[#c85a3a] border border-[#c85a3a]/25">
              {recipe.review.time >= 4 ? 'Quick' : recipe.review.time <= 2 ? 'Takes Time' : 'Avg Time'} {recipe.review.time}/5
            </span>
          </div>
        )}

        {/* Meta Stats row */}
        <div className="mt-auto pt-3 border-t border-[#07263c]/20 flex flex-wrap gap-2 items-center justify-between text-xs text-[#07263c]/70 font-medium">
          <div className="flex flex-wrap items-center gap-3">
            {(recipe.prepTime || recipe.cookTime) && (
              <span className="flex items-center space-x-1">
                <Clock className="w-3.5 h-3.5 text-[#07263c]" />
                <span>{recipe.cookTime || recipe.prepTime}</span>
              </span>
            )}
            {recipe.servings && (
              <span className="flex items-center space-x-1">
                <Users className="w-3.5 h-3.5 text-[#becfd7]" />
                <span>{recipe.servings}</span>
              </span>
            )}
            {isLinkRecipe && !recipe.prepTime && (
              <span className="text-[#07263c] font-medium flex items-center space-x-1">
                <Globe className="w-3.5 h-3.5" />
                <span>Online Recipe</span>
              </span>
            )}
          </div>

 {recipe.contributorName && (
 <span className="text-[#07263c]/70">
 Shared by {recipe.contributorName}
 </span>
 )}
 </div>
 </div>
 </div>
 );
};
