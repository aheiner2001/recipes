import React, { useState } from 'react';
import { Recipe, MealReview } from '../types/recipe';
import {
  X,
  Clock,
  Flame,
  Users,
  Heart,
  Edit2,
  Trash2,
  ExternalLink,
  Printer,
  Share2,
  Check,
  CheckCircle2,
  Globe
} from 'lucide-react';
import { toggleFavorite, saveRecipeReview } from '../services/recipeService';

interface RecipeDetailModalProps {
  recipe: Recipe;
  onClose: () => void;
  onEdit: (recipe: Recipe) => void;
  onDelete: (id: string) => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  onClose,
  onEdit,
  onDelete,
}) => {
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isEditingReview, setIsEditingReview] = useState(false);
  const [ease, setEase] = useState<1 | 2 | 3 | 4 | 5>(recipe.review?.ease ?? 4);
  const [price, setPrice] = useState<1 | 2 | 3 | 4 | 5>(recipe.review?.price ?? 4);
  const [time, setTime] = useState<1 | 2 | 3 | 4 | 5>(recipe.review?.time ?? 4);
  const [reviewNote, setReviewNote] = useState(recipe.review?.note ?? '');
  const [savingReview, setSavingReview] = useState(false);

  const handleSaveReview = async () => {
    if (!recipe.id) return;
    setSavingReview(true);
    try {
      const nextReview: MealReview = {
        ease,
        price,
        time,
        ...(reviewNote.trim() ? { note: reviewNote.trim() } : {}),
        updatedAt: Date.now(),
      };
      await saveRecipeReview(recipe.id, nextReview);
      setIsEditingReview(false);
    } finally {
      setSavingReview(false);
    }
  };

  const handleClearReview = async () => {
    if (!recipe.id) return;
    setSavingReview(true);
    try {
      await saveRecipeReview(recipe.id, null);
      setReviewNote('');
      setIsEditingReview(false);
    } finally {
      setSavingReview(false);
    }
  };

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: recipe.title,
        text: `Check out ${recipe.title} from The Goodman Family Cookbook!`,
        url: recipe.sourceUrl || window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(recipe.sourceUrl || window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const isLinkRecipe = recipe.sourceType === 'url' && !!recipe.sourceUrl;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-warmgray-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="bg-cream-50 w-full max-w-4xl rounded-3xl shadow-lift border border-warmgray-200/80 overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Sticky Actions Bar */}
        <div className="bg-cream-100/90 backdrop-blur-md px-6 py-3.5 border-b border-warmgray-200/70 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-cream-200 text-warmgray-700">
              {recipe.category}
            </span>
            {recipe.contributorName && (
              <span className="text-xs text-warmgray-500 hidden sm:inline">
                by <strong className="text-warmgray-800">{recipe.contributorName}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {/* Favorite toggle */}
            <button
              onClick={() => toggleFavorite(recipe)}
              className={`p-2 rounded-xl border transition-smooth ${
                recipe.isFavorite
                  ? 'bg-berry-50 border-berry-200 text-berry-600'
                  : 'bg-white border-warmgray-200 text-warmgray-400 hover:text-berry-500'
              }`}
              title={recipe.isFavorite ? 'Favorited' : 'Add to Favorites'}
            >
              <Heart className={`w-5 h-5 ${recipe.isFavorite ? 'fill-current' : ''}`} />
            </button>

            {/* Print Recipe */}
            {!isLinkRecipe && (
              <button
                onClick={handlePrint}
                className="p-2 rounded-xl bg-white border border-warmgray-200 text-warmgray-600 hover:text-warmgray-900 hover:bg-warmgray-50 transition-smooth"
                title="Print Recipe"
              >
                <Printer className="w-5 h-5" />
              </button>
            )}

            {/* Share Recipe */}
            <button
              onClick={handleShare}
              className="p-2 rounded-xl bg-white border border-warmgray-200 text-warmgray-600 hover:text-warmgray-900 hover:bg-warmgray-50 transition-smooth"
              title="Share or Copy Link"
            >
              {copied ? <Check className="w-5 h-5 text-sage-600" /> : <Share2 className="w-5 h-5" />}
            </button>

            {/* Edit */}
            <button
              onClick={() => onEdit(recipe)}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white border border-warmgray-200 text-warmgray-700 hover:bg-warmgray-50 font-medium text-xs transition-smooth"
            >
              <Edit2 className="w-4 h-4 text-terracotta-600" />
              <span className="hidden sm:inline">Edit</span>
            </button>

            {/* Delete */}
            {confirmDelete ? (
              <div className="flex items-center space-x-1 bg-berry-50 px-2 py-1 rounded-xl border border-berry-200">
                <span className="text-xs text-berry-700 font-medium">Delete?</span>
                <button
                  onClick={() => recipe.id && onDelete(recipe.id)}
                  className="px-2 py-0.5 rounded bg-berry-600 text-white text-xs font-semibold"
                >
                  Yes
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-0.5 rounded bg-white text-warmgray-600 text-xs font-semibold"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                className="p-2 rounded-xl text-warmgray-400 hover:text-berry-600 hover:bg-berry-50 transition-smooth"
                title="Delete Recipe"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}

            {/* Close */}
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center text-warmgray-400 hover:text-warmgray-700 hover:bg-warmgray-200 transition-smooth ml-1"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-8 flex-1">
          {/* Top Banner: Image & Main Info */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {recipe.imageUrl ? (
              <div className="md:col-span-5 rounded-2xl overflow-hidden shadow-card border border-warmgray-200 bg-warmgray-100 aspect-square sm:aspect-4/3 md:aspect-square">
                <img
                  src={recipe.imageUrl}
                  alt={recipe.title}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : isLinkRecipe ? (
              <div className="md:col-span-5 rounded-2xl overflow-hidden border border-terracotta-200 bg-gradient-to-br from-cream-100 to-terracotta-100 aspect-square flex flex-col items-center justify-center p-6 text-center">
                <Globe className="w-14 h-14 text-terracotta-500 mb-2" />
                <span className="text-sm font-semibold text-terracotta-800">
                  {recipe.contributorName || 'Website Bookmark'}
                </span>
              </div>
            ) : null}

            <div className={`${recipe.imageUrl || isLinkRecipe ? 'md:col-span-7' : 'md:col-span-12'} space-y-4`}>
              <div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-warmgray-900 tracking-tight leading-snug">
                  {recipe.title}
                </h1>
                {recipe.subtitle && (
                  <p className="text-sm sm:text-base text-warmgray-600 mt-2 font-normal leading-relaxed">
                    {recipe.subtitle}
                  </p>
                )}
              </div>

              {/* Cooking Quick Stats if present */}
              {(recipe.prepTime || recipe.cookTime || recipe.servings) && (
                <div className="flex flex-wrap gap-3 pt-2">
                  {recipe.prepTime && (
                    <div className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-cream-200/80 border border-warmgray-200/60 text-xs font-medium text-warmgray-700">
                      <Clock className="w-4 h-4 text-terracotta-600" />
                      <span>Prep: {recipe.prepTime}</span>
                    </div>
                  )}
                  {recipe.cookTime && (
                    <div className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-cream-200/80 border border-warmgray-200/60 text-xs font-medium text-warmgray-700">
                      <Flame className="w-4 h-4 text-sunflower-600" />
                      <span>Cook: {recipe.cookTime}</span>
                    </div>
                  )}
                  {recipe.servings && (
                    <div className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-cream-200/80 border border-warmgray-200/60 text-xs font-medium text-warmgray-700">
                      <Users className="w-4 h-4 text-sage-600" />
                      <span>{recipe.servings}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Family Story Memory Card */}
              {recipe.storyNote && (
                <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 relative text-warmgray-800">
                  <span className="text-amber-500 text-lg font-serif italic absolute top-2 right-3 select-none">
                    Family Note
                  </span>
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-1">
                    💝 Goodman Family Memory:
                  </p>
                  <p className="text-sm font-serif italic text-warmgray-800 leading-relaxed">
                    "{recipe.storyNote}"
                  </p>
                </div>
              )}

              {/* Optional Meal Review (Ease, Price, Time) */}
              <div className="p-4 rounded-2xl bg-white border border-warmgray-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-warmgray-700">
                      Meal Review (Optional)
                    </h4>
                    <p className="text-xs text-warmgray-500">
                      Rate how easy, budget-friendly, and quick this meal is.
                    </p>
                  </div>
                  {!isEditingReview && (
                    <button
                      type="button"
                      onClick={() => setIsEditingReview(true)}
                      className="px-3 py-1.5 rounded-xl bg-cream-100 hover:bg-cream-200 text-warmgray-800 text-xs font-semibold transition-smooth"
                    >
                      {recipe.review ? 'Edit Review' : 'Add Review'}
                    </button>
                  )}
                </div>

                {!isEditingReview && recipe.review && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sage-100 text-sage-800 border border-sage-200">
                        Ease: {recipe.review.ease}/5 ({recipe.review.ease >= 4 ? 'Super Easy' : recipe.review.ease <= 2 ? 'Effortful' : 'Medium'})
                      </span>
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                        Price: {recipe.review.price}/5 ({recipe.review.price >= 4 ? 'Cheap' : recipe.review.price <= 2 ? 'Splurge' : 'Moderate'})
                      </span>
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-terracotta-100 text-terracotta-800 border border-terracotta-200">
                        Time: {recipe.review.time}/5 ({recipe.review.time >= 4 ? 'Quick' : recipe.review.time <= 2 ? 'Takes Time' : 'Avg Time'})
                      </span>
                    </div>
                    {recipe.review.note && (
                      <p className="text-xs italic text-warmgray-700 bg-cream-50 px-3 py-2 rounded-xl border border-warmgray-200/60">
                        "{recipe.review.note}"
                      </p>
                    )}
                  </div>
                )}

                {isEditingReview && (
                  <div className="space-y-3 pt-1">
                    {[
                      { label: 'Ease', low: 'Effortful', high: 'Super Easy', val: ease, set: setEase },
                      { label: 'Price', low: 'Splurge', high: 'Cheap', val: price, set: setPrice },
                      { label: 'Time', low: 'Takes Time', high: 'Quick', val: time, set: setTime },
                    ].map((row) => (
                      <div key={row.label} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-warmgray-800">
                          {row.label} <span className="font-normal text-warmgray-500">({row.low} → {row.high})</span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          {([1, 2, 3, 4, 5] as const).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => row.set(n)}
                              className={`w-8 h-8 rounded-lg text-xs font-bold border transition-smooth ${
                                row.val === n
                                  ? 'bg-terracotta-500 text-white border-terracotta-600'
                                  : 'bg-cream-50 text-warmgray-700 border-warmgray-200 hover:bg-cream-100'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}

                    <input
                      type="text"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Optional note (e.g., Great weeknight meal, cheap ingredients)"
                      className="w-full px-3 py-2 rounded-xl border border-warmgray-200 text-xs bg-cream-50 focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                    />

                    <div className="flex items-center justify-end space-x-2">
                      {recipe.review && (
                        <button
                          type="button"
                          disabled={savingReview}
                          onClick={handleClearReview}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-berry-600 hover:bg-berry-50 transition-smooth"
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={savingReview}
                        onClick={() => setIsEditingReview(false)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-warmgray-600 hover:bg-warmgray-100 transition-smooth"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingReview}
                        onClick={handleSaveReview}
                        className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-terracotta-500 hover:bg-terracotta-600 text-white transition-smooth"
                      >
                        {savingReview ? 'Saving...' : 'Save Review'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Large Direct Click-To-Open Button for Website Links */}
              {isLinkRecipe && (
                <div className="pt-3">
                  <a
                    href={recipe.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-2.5 px-6 py-3.5 rounded-2xl bg-terracotta-500 hover:bg-terracotta-600 active:scale-95 text-white font-bold text-base shadow-card hover:shadow-lift transition-smooth"
                  >
                    <span>Open Full Recipe on {recipe.contributorName || 'Website'}</span>
                    <ExternalLink className="w-5 h-5" />
                  </a>
                  <p className="text-xs text-warmgray-500 mt-2">
                    Takes you directly to the original website with step-by-step instructions.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Standard Recipe Ingredients & Instructions (for manual recipes) */}
          {!isLinkRecipe && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-4 border-t border-warmgray-200/80">
              {/* Ingredients Column */}
              <div className="md:col-span-5 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-warmgray-200">
                  <h3 className="font-serif text-lg font-bold text-warmgray-900 flex items-center space-x-2">
                    <span>🥕 Ingredients</span>
                  </h3>
                  <span className="text-xs text-warmgray-500 italic">
                    Tap to cross off
                  </span>
                </div>

                <ul className="space-y-2.5">
                  {recipe.ingredients.map((ing, idx) => {
                    const isChecked = !!checkedIngredients[idx];
                    return (
                      <li
                        key={idx}
                        onClick={() => toggleIngredient(idx)}
                        className={`flex items-start space-x-3 p-2.5 rounded-xl cursor-pointer transition-smooth select-none ${
                          isChecked
                            ? 'bg-sage-50 text-warmgray-400 line-through'
                            : 'bg-white hover:bg-cream-100 text-warmgray-800 border border-warmgray-200/70 shadow-soft'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {isChecked ? (
                            <CheckCircle2 className="w-4 h-4 text-sage-600" />
                          ) : (
                            <div className="w-4 h-4 rounded border-2 border-warmgray-300" />
                          )}
                        </div>
                        <span className="text-sm font-medium leading-relaxed">{ing}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Instructions Column */}
              <div className="md:col-span-7 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-warmgray-200">
                  <h3 className="font-serif text-lg font-bold text-warmgray-900 flex items-center space-x-2">
                    <span>🥣 Directions</span>
                  </h3>
                </div>

                <div className="space-y-4">
                  {recipe.instructions.map((step, idx) => {
                    const isDone = !!checkedSteps[idx];
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleStep(idx)}
                        className={`flex items-start space-x-3.5 p-4 rounded-2xl cursor-pointer transition-smooth border ${
                          isDone
                            ? 'bg-sage-50/60 border-sage-200 text-warmgray-500'
                            : 'bg-white border-warmgray-200/80 shadow-soft hover:shadow-card'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 transition-smooth ${
                            isDone
                              ? 'bg-sage-500 text-white'
                              : 'bg-terracotta-100 text-terracotta-700'
                          }`}
                        >
                          {isDone ? '✓' : idx + 1}
                        </span>
                        <p
                          className={`text-sm sm:text-base leading-relaxed ${
                            isDone ? 'line-through text-warmgray-400' : 'text-warmgray-800'
                          }`}
                        >
                          {step}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
