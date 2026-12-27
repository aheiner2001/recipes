import React, { useState, useEffect } from 'react';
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
 Globe,
 MessageSquare,
 Plus
} from 'lucide-react';
import { toggleFavorite, updateRecipe, addRecipeTip, incrementMadeCount, getSavedAuthorNames, saveAuthorName, saveRecipeReview, getRecipeEmoji } from '../services/recipeService';

interface RecipeDetailModalProps {
 recipe: Recipe;
 onClose: () => void;
 onEdit: (recipe: Recipe) => void;
 onDelete: (id: string) => void;
 onDiscussRecipe?: (recipe: Recipe) => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
 recipe,
 onClose,
 onEdit,
 onDelete,
 onDiscussRecipe,
}) => {
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(recipe.storyNote || '');
  const [tipAuthor, setTipAuthor] = useState(getSavedAuthorNames()[0] || '');
  const [tipText, setTipText] = useState('');
  const [savingTip, setSavingTip] = useState(false);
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

 useEffect(() => {
 const handleKeyDown = (e: KeyboardEvent) => {
 if (e.key === 'Escape') onClose();
 };
 window.addEventListener('keydown', handleKeyDown);
 return () => window.removeEventListener('keydown', handleKeyDown);
 }, [onClose]);

 const handleSaveNote = async () => {
 if (!recipe.id) return;
 await updateRecipe(recipe.id, { storyNote: noteDraft.trim() });
 setEditingNote(false);
 };

 const handleAddTip = async (e: React.FormEvent) => {
 e.preventDefault();
 if (!recipe.id || !tipText.trim()) return;
 setSavingTip(true);
 try {
 const author = tipAuthor.trim() || 'Anonymous';
 if (tipAuthor.trim()) saveAuthorName(author);
 await addRecipeTip(recipe.id, {
 id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
 author,
 text: tipText.trim(),
 createdAt: Date.now(),
 });
 setTipText('');
 } finally {
 setSavingTip(false);
 }
 };
 const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
 const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
 const [copied, setCopied] = useState(false);
 const [confirmDelete, setConfirmDelete] = useState(false);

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
 <div className="fixed inset-0 z-50 bg-[#07263c]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6 animate-fadeIn">
 <div className="bg-[#ffffff] w-full max-w-4xl rounded-t-2xl sm:rounded-xl border border-[#07263c] overflow-hidden h-[92dvh] sm:h-auto sm:max-h-[92vh] flex flex-col">
 {/* Sticky Actions Bar */}
 <div className="bg-[#f8fafb]/95 backdrop-blur-md px-3.5 sm:px-6 py-2.5 sm:py-3.5 border-b border-[#07263c] flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20">
 <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
 <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#becfd7]/30 text-[#07263c]">
 {recipe.category}
 </span>
 {recipe.contributorName && (
 <span className="text-xs text-[#07263c]/70 hidden sm:inline">
 by <strong className="text-[#07263c]">{recipe.contributorName}</strong>
 </span>
 )}
 </div>

 <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
 {/* Made This Counter */}
 <button
 type="button"
 onClick={() => { if (recipe.id) incrementMadeCount(recipe.id); }}
 className="px-2.5 py-1.5 rounded-xl bg-[#1b4332]/10 border border-[#1b4332]/30 hover:bg-[#1b4332] text-xs font-bold text-[#1b4332] hover:text-white transition-smooth"
 title="Tap when you cook this recipe"
 >
 Made this{recipe.madeCount ? ` · ${recipe.madeCount}` : ''}
 </button>

 {/* Favorite toggle */}
 <button
 onClick={() => toggleFavorite(recipe)}
 className={`p-2 rounded-xl border transition-smooth ${
 recipe.isFavorite
 ? 'bg-[#f8fafb] border-[#07263c] text-[#07263c]'
 : 'bg-white border-[#07263c] text-[#07263c]/50 hover:text-[#07263c]'
 }`}
 title={recipe.isFavorite ? 'Favorited' : 'Add to Favorites'}
 >
 <Heart className={`w-5 h-5 ${recipe.isFavorite ? 'fill-current' : ''}`} />
 </button>

 {/* Print Recipe */}
 {!isLinkRecipe && (
 <button
 onClick={handlePrint}
 className="p-2 rounded-xl bg-white border border-[#07263c] text-[#07263c]/80 hover:text-[#07263c] hover:bg-[#f8fafb] transition-smooth"
 title="Print Recipe"
 >
 <Printer className="w-5 h-5" />
 </button>
 )}

 {/* Share Recipe */}
 <button
 onClick={handleShare}
 className="p-2 rounded-xl bg-white border border-[#07263c] text-[#07263c]/80 hover:text-[#07263c] hover:bg-[#f8fafb] transition-smooth"
 title="Share or Copy Link"
 >
 {copied ? <Check className="w-5 h-5 text-[#becfd7]" /> : <Share2 className="w-5 h-5" />}
 </button>

 {/* Edit */}
 <button
 onClick={() => onEdit(recipe)}
 className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white border border-[#07263c] text-[#07263c] hover:bg-[#f8fafb] font-medium text-xs transition-smooth"
 >
 <Edit2 className="w-4 h-4 text-[#07263c]" />
 <span className="hidden sm:inline">Edit</span>
 </button>

 {/* Delete */}
 {confirmDelete ? (
 <div className="flex items-center space-x-1 bg-[#f8fafb] px-2 py-1 rounded-xl border border-[#07263c]">
 <span className="text-xs text-[#07263c] font-medium">Delete?</span>
 <button
 onClick={() => recipe.id && onDelete(recipe.id)}
 className="px-2 py-0.5 rounded bg-[#07263c] text-white text-xs font-semibold"
 >
 Yes
 </button>
 <button
 onClick={() => setConfirmDelete(false)}
 className="px-2 py-0.5 rounded bg-white text-[#07263c]/80 text-xs font-semibold"
 >
 No
 </button>
 </div>
 ) : (
 <button
 onClick={() => setConfirmDelete(true)}
 className="p-2 rounded-xl text-[#07263c]/50 hover:text-[#07263c] hover:bg-[#f8fafb] transition-smooth"
 title="Delete Recipe"
 >
 <Trash2 className="w-5 h-5" />
 </button>
 )}

 {/* Close */}
 <button
 onClick={onClose}
 className="w-9 h-9 rounded-full flex items-center justify-center text-[#07263c]/50 hover:text-[#07263c] hover:bg-[#07263c]/20 transition-smooth ml-1"
 >
 <X className="w-6 h-6" />
 </button>
 </div>
 </div>

 {/* Scrollable Content */}
 <div className="p-4 sm:p-8 overflow-y-auto space-y-5 sm:space-y-8 flex-1 min-w-0">
 {/* Top Banner: Image & Main Info */}
 <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-start">
 {recipe.imageUrl ? (
 <div className="md:col-span-5 rounded-xl overflow-hidden border border-[#d6d7d8] bg-[#ffffff] aspect-[16/9] sm:aspect-[4/3] md:aspect-square">
 <img
 src={recipe.imageUrl}
 alt={recipe.title}
 className="w-full h-full object-cover"
 />
 </div>
 ) : isLinkRecipe ? (
 <div className="md:col-span-5 rounded-xl overflow-hidden border border-[#d6d7d8] bg-gradient-to-br from-[#f9f6f0] to-[#becfd7]/40 aspect-[16/9] sm:aspect-[4/3] md:aspect-square flex flex-col items-center justify-center p-6 text-center">
 <span className="text-6xl mb-2 select-none">{getRecipeEmoji(recipe)}</span>
 <span className="text-xs font-semibold text-[#07263c]/70">
 Website Bookmark
 </span>
 </div>
 ) : null}

 <div className={`${recipe.imageUrl || isLinkRecipe ? 'md:col-span-7' : 'md:col-span-12'} space-y-4 min-w-0`}>
 <div>
 <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#07263c] tracking-tight leading-snug">
 {recipe.title}
 </h1>
 {recipe.subtitle && (
 <p className="text-sm sm:text-base text-[#07263c]/80 mt-2 font-normal leading-relaxed">
 {recipe.subtitle}
 </p>
 )}
 </div>

 {/* Cooking Quick Stats if present */}
 {(recipe.prepTime || recipe.cookTime || recipe.servings) && (
 <div className="flex flex-wrap gap-3 pt-2">
 {recipe.prepTime && (
 <div className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#becfd7]/30/80 border border-[#07263c]/60 text-xs font-medium text-[#07263c]">
 <Clock className="w-4 h-4 text-[#07263c]" />
 <span>Prep: {recipe.prepTime}</span>
 </div>
 )}
 {recipe.cookTime && (
 <div className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#becfd7]/30/80 border border-[#07263c]/60 text-xs font-medium text-[#07263c]">
 <Flame className="w-4 h-4 text-sunflower-600" />
 <span>Cook: {recipe.cookTime}</span>
 </div>
 )}
 {recipe.servings && (
 <div className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#becfd7]/30/80 border border-[#07263c]/60 text-xs font-medium text-[#07263c]">
 <Users className="w-4 h-4 text-[#becfd7]" />
 <span>{recipe.servings}</span>
 </div>
 )}
 </div>
 )}

 {/* Author's Note (Editable) */}
 <div className="p-4 rounded-xl bg-[#becfd7]/30 border border-[#d6d7d8] relative text-[#07263c]">
 <div className="flex items-center justify-between mb-1.5">
 <p className="text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Note
 </p>
 <button
 type="button"
 onClick={() => {
 setNoteDraft(recipe.storyNote || '');
 setEditingNote(!editingNote);
 }}
 className="text-xs font-semibold text-[#c85a3a] hover:underline"
 >
 {editingNote ? 'Cancel' : recipe.storyNote ? 'Edit' : '+ Add note'}
 </button>
 </div>
 {editingNote ? (
 <div className="space-y-2">
 <textarea
 rows={2}
 value={noteDraft}
 onChange={(e) => setNoteDraft(e.target.value)}
 placeholder="Add your note about this recipe..."
 className="w-full px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <button
 type="button"
 onClick={handleSaveNote}
 className="px-3 py-1.5 rounded-xl bg-[#07263c] text-[#ffffff] text-xs font-bold hover:bg-[#07263c] transition-smooth"
 >
 Save Note
 </button>
 </div>
 ) : recipe.storyNote ? (
 <p className="text-sm font-serif italic text-[#07263c] leading-relaxed">
 {recipe.storyNote}
 </p>
 ) : (
 <p className="text-xs text-[#07263c]/60 italic">No note yet.</p>
 )}
 </div>

 {/* Tips & Variations */}
 <div className="p-4 rounded-xl bg-[#f8fafb] border border-[#d6d7d8] space-y-3">
 <div className="flex items-center justify-between">
 <p className="text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Tips & Variations ({recipe.tips?.length || 0})
 </p>
 {onDiscussRecipe && (
 <button
 type="button"
 onClick={() => onDiscussRecipe(recipe)}
 className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#1b4332]/10 border border-[#1b4332]/40 text-xs font-bold text-[#1b4332] hover:bg-[#1b4332]/20 transition-smooth"
 >
 <MessageSquare className="w-3.5 h-3.5" />
 <span>Ask / Discuss</span>
 </button>
 )}
 </div>
 {recipe.tips && recipe.tips.length > 0 && (
 <ul className="space-y-2">
 {recipe.tips.map((t) => (
 <li key={t.id} className="text-sm text-[#07263c] bg-white px-3 py-2 rounded-xl border border-[#07263c]/30">
 <span className="font-bold text-[#c85a3a]">{t.author}: </span>
 <span>{t.text}</span>
 </li>
 ))}
 </ul>
 )}
 <form onSubmit={handleAddTip} className="flex flex-col sm:flex-row gap-2">
 <input
 type="text"
 placeholder="Your name"
 value={tipAuthor}
 onChange={(e) => setTipAuthor(e.target.value)}
 className="sm:w-32 px-3 py-1.5 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Add a tip or variation..."
 value={tipText}
 onChange={(e) => setTipText(e.target.value)}
 className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <button
 type="submit"
 disabled={savingTip || !tipText.trim()}
 className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-[#c85a3a] text-white text-xs font-bold hover:bg-[#b0482a] disabled:opacity-50 transition-smooth"
 >
 <Plus className="w-3.5 h-3.5" />
 <span>Add Tip</span>
 </button>
 </form>
 </div>

 {/* Optional Meal Review (Ease, Price, Time) */}
 <div className="p-4 rounded-xl bg-white border border-[#d6d7d8] space-y-3">
 <div className="flex items-center justify-between">
 <div>
 <h4 className="text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Meal Review (Optional)
 </h4>
 <p className="text-xs text-[#07263c]/70">
 Rate how easy, budget-friendly, and quick this meal is.
 </p>
 </div>
 {!isEditingReview && (
 <button
 type="button"
 onClick={() => setIsEditingReview(true)}
 className="px-3 py-1.5 rounded-xl bg-[#becfd7]/30 hover:bg-[#becfd7]/50 text-[#07263c] text-xs font-semibold transition-smooth"
 >
 {recipe.review ? 'Edit Review' : 'Add Review'}
 </button>
 )}
 </div>

 {!isEditingReview && recipe.review && (
 <div className="space-y-2">
 <div className="flex flex-wrap gap-2">
 <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#1b4332]/10 text-[#1b4332] border border-[#1b4332]/25">
 Ease: {recipe.review.ease}/5 ({recipe.review.ease >= 4 ? 'Super Easy' : recipe.review.ease <= 2 ? 'Effortful' : 'Medium'})
 </span>
 <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
 Price: {recipe.review.price}/5 ({recipe.review.price >= 4 ? 'Cheap' : recipe.review.price <= 2 ? 'Splurge' : 'Moderate'})
 </span>
 <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#c85a3a]/10 text-[#c85a3a] border border-[#c85a3a]/25">
 Time: {recipe.review.time}/5 ({recipe.review.time >= 4 ? 'Quick' : recipe.review.time <= 2 ? 'Takes Time' : 'Avg Time'})
 </span>
 </div>
 {recipe.review.note && (
 <p className="text-xs italic text-[#07263c] bg-[#f8fafb] px-3 py-2 rounded-xl border border-[#d6d7d8]">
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
 <div className="text-xs font-semibold text-[#07263c]">
 {row.label} <span className="font-normal text-[#07263c]/70">({row.low} → {row.high})</span>
 </div>
 <div className="flex items-center space-x-1.5">
 {([1, 2, 3, 4, 5] as const).map((n) => (
 <button
 key={n}
 type="button"
 onClick={() => row.set(n)}
 className={`w-8 h-8 rounded-lg text-xs font-bold border transition-smooth ${
 row.val === n
 ? 'bg-[#c85a3a] text-white border-[#b0482a]'
 : 'bg-[#f8fafb] text-[#07263c] border-[#d6d7d8] hover:bg-[#becfd7]/30'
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
 className="w-full px-3 py-2 rounded-xl border border-[#d6d7d8] text-xs bg-[#f8fafb] text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />

 <div className="flex items-center justify-end space-x-2">
 {recipe.review && (
 <button
 type="button"
 disabled={savingReview}
 onClick={handleClearReview}
 className="px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-smooth"
 >
 Clear
 </button>
 )}
 <button
 type="button"
 disabled={savingReview}
 onClick={() => setIsEditingReview(false)}
 className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#07263c]/70 hover:bg-[#becfd7]/30 transition-smooth"
 >
 Cancel
 </button>
 <button
 type="button"
 disabled={savingReview}
 onClick={handleSaveReview}
 className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#c85a3a] hover:bg-[#b0482a] text-white transition-smooth"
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
 className="inline-flex items-center space-x-2.5 px-6 py-3.5 rounded-xl bg-[#07263c] hover:bg-[#0b3959] active:scale-95 text-white font-bold text-base hover: transition-smooth"
 >
 <span>Open Full Recipe</span>
 <ExternalLink className="w-5 h-5" />
 </a>
 <p className="text-xs text-[#07263c]/70 mt-2">
 {recipe.contributorName ? `Shared by ${recipe.contributorName} · ` : ''}Opens the original recipe website.
 </p>
 </div>
 )}
 </div>
 </div>

 {/* Standard Recipe Ingredients & Instructions (for manual recipes) */}
 {!isLinkRecipe && (
 <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-4 border-t border-[#07263c]">
 {/* Ingredients Column */}
 <div className="md:col-span-5 space-y-4">
 <div className="flex items-center justify-between pb-2 border-b border-[#07263c]">
 <h3 className="font-serif text-lg font-bold text-[#07263c] flex items-center space-x-2">
 <span>🥕 Ingredients</span>
 </h3>
 <span className="text-xs text-[#07263c]/70 italic">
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
 ? 'bg-[#becfd7]/15 text-[#07263c]/50 line-through'
 : 'bg-white hover:bg-[#f8fafb] text-[#07263c] border border-[#07263c] '
 }`}
 >
 <div className="mt-0.5 shrink-0">
 {isChecked ? (
 <CheckCircle2 className="w-4 h-4 text-[#becfd7]" />
 ) : (
 <div className="w-4 h-4 rounded border border-[#d6d7d8]" />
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
 <div className="flex items-center justify-between pb-2 border-b border-[#07263c]">
 <h3 className="font-serif text-lg font-bold text-[#07263c] flex items-center space-x-2">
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
 className={`flex items-start space-x-3.5 p-4 rounded-xl cursor-pointer transition-smooth border ${
 isDone
 ? 'bg-[#1b4332]/10 border-[#1b4332]/40 text-[#07263c]/70'
 : 'bg-[#f9f6f0] border-[#d6d7d8] hover:border-[#07263c]'
 }`}
 >
 <span
 className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 transition-smooth ${
 isDone
 ? 'bg-[#1b4332] text-white'
 : 'bg-[#07263c] text-white'
 }`}
 >
 {isDone ? '✓' : idx + 1}
 </span>
 <p
 className={`text-base leading-relaxed ${
 isDone ? 'line-through text-[#07263c]/50' : 'text-[#07263c]'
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
