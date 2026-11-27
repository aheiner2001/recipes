import React, { useState } from 'react';
import { Recipe } from '../types/recipe';
import {
  X,
  Upload,
  Link as LinkIcon,
  BookOpen,
  Image as ImageIcon,
  Plus,
  Trash2,
  Loader2,
  Check,
  ExternalLink,
  Globe
} from 'lucide-react';
import { uploadRecipePhoto } from '../services/imageService';
import { createRecipe, updateRecipe } from '../services/recipeService';
import { fetchLinkPreview, parseUrlFallback, LinkPreviewData } from '../services/linkPreviewService';

interface RecipeModalProps {
  recipe?: Recipe | null;
  onClose: () => void;
  onSaved: () => void;
}

export const RecipeModal: React.FC<RecipeModalProps> = ({
  recipe,
  onClose,
  onSaved,
}) => {
  const isEditing = !!recipe;

  // Active tab: manual writing, link bookmark, or photo
  const [activeTab, setActiveTab] = useState<'manual' | 'url' | 'photo'>(
    recipe?.sourceType === 'url' ? 'url' : 'manual'
  );

  // Link only mode state
  const [websiteLink, setWebsiteLink] = useState(recipe?.sourceUrl || '');
  const [linkPreview, setLinkPreview] = useState<LinkPreviewData | null>(
    recipe?.sourceUrl
      ? {
          title: recipe.title,
          description: recipe.subtitle || '',
          imageUrl: recipe.imageUrl,
          siteName: recipe.contributorName || 'Online Recipe',
          url: recipe.sourceUrl,
        }
      : null
  );
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  // Form Fields
  const [title, setTitle] = useState(recipe?.title || '');
  const [subtitle, setSubtitle] = useState(recipe?.subtitle || '');
  const [category, setCategory] = useState<Recipe['category']>(recipe?.category || 'Dinners');
  const [prepTime, setPrepTime] = useState(recipe?.prepTime || '');
  const [cookTime, setCookTime] = useState(recipe?.cookTime || '');
  const [servings, setServings] = useState(recipe?.servings || '');
  const [storyNote, setStoryNote] = useState(recipe?.storyNote || '');
  const [contributorName, setContributorName] = useState(recipe?.contributorName || 'Mom & Dad');
  const [imageUrl, setImageUrl] = useState(recipe?.imageUrl || '');
  const [sourceUrl, setSourceUrl] = useState(recipe?.sourceUrl || '');

  // Ingredients and Instructions
  const [ingredients, setIngredients] = useState<string[]>(
    recipe?.ingredients?.length ? recipe.ingredients : ['']
  );
  const [instructions, setInstructions] = useState<string[]>(
    recipe?.instructions?.length ? recipe.instructions : ['']
  );

  // Quick bulk text mode
  const [bulkIngredientsMode, setBulkIngredientsMode] = useState(false);
  const [bulkIngredientsText, setBulkIngredientsText] = useState(
    recipe?.ingredients?.join('\n') || ''
  );

  const [bulkInstructionsMode, setBulkInstructionsMode] = useState(false);
  const [bulkInstructionsText, setBulkInstructionsText] = useState(
    recipe?.instructions?.join('\n') || ''
  );

  // Image upload & save status
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When user pastes a website link, auto-fetch preview
  const handleLinkInputBlur = async (val: string) => {
    const raw = val.trim();
    if (!raw) return;

    // Instant local fallback
    const instant = parseUrlFallback(raw);
    setLinkPreview(instant);
    setTitle(instant.title);
    setSourceUrl(instant.url);
    if (!contributorName || contributorName === 'Mom & Dad') {
      setContributorName(instant.siteName);
    }

    // Attempt rich preview
    setIsLoadingPreview(true);
    try {
      const rich = await fetchLinkPreview(raw);
      setLinkPreview(rich);
      if (rich.title) setTitle(rich.title);
      if (rich.description) setSubtitle(rich.description);
      if (rich.imageUrl) setImageUrl(rich.imageUrl);
      if (rich.siteName) setContributorName(rich.siteName);
      setSourceUrl(rich.url);
    } catch {
      // Keep instant preview
    } finally {
      setIsLoadingPreview(false);
    }
  };

  // Handlers for dynamic ingredients
  const handleAddIngredient = () => {
    setIngredients([...ingredients, '']);
  };

  const handleUpdateIngredient = (index: number, val: string) => {
    const updated = [...ingredients];
    updated[index] = val;
    setIngredients(updated);
  };

  const handleRemoveIngredient = (index: number) => {
    if (ingredients.length === 1) {
      setIngredients(['']);
      return;
    }
    setIngredients(ingredients.filter((_, i) => i !== index));
  };

  // Handlers for dynamic instructions
  const handleAddInstruction = () => {
    setInstructions([...instructions, '']);
  };

  const handleUpdateInstruction = (index: number, val: string) => {
    const updated = [...instructions];
    updated[index] = val;
    setInstructions(updated);
  };

  const handleRemoveInstruction = (index: number) => {
    if (instructions.length === 1) {
      setInstructions(['']);
      return;
    }
    setInstructions(instructions.filter((_, i) => i !== index));
  };

  // Handle Photo Upload
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingImage(true);
      setError(null);
      const url = await uploadRecipePhoto(file);
      setImageUrl(url);
    } catch (err: any) {
      console.error(err);
      setError('Could not process photo. Please try a different image.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Save handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    // If in Link mode, ensure we have a valid link
    if (activeTab === 'url') {
      const linkToSave = websiteLink.trim() || sourceUrl.trim();
      if (!linkToSave) {
        setError('Please paste a recipe website address.');
        return;
      }

      const preview = linkPreview || parseUrlFallback(linkToSave);
      const finalTitle = title.trim() || preview.title;

      setIsSaving(true);
      setError(null);

      try {
        const linkRecipeData = {
          title: finalTitle,
          subtitle: subtitle.trim() || preview.description,
          category,
          sourceType: 'url' as const,
          sourceUrl: preview.url,
          imageUrl: imageUrl.trim() || preview.imageUrl || '',
          storyNote: storyNote.trim(),
          contributorName: contributorName.trim() || preview.siteName,
          prepTime: prepTime.trim(),
          cookTime: cookTime.trim(),
          servings: servings.trim(),
          ingredients: ['Visit link to view full ingredients and measurements.'],
          instructions: ['Click the link button to open the full recipe on the original website.'],
        };

        if (isEditing && recipe?.id) {
          await updateRecipe(recipe.id, linkRecipeData);
        } else {
          await createRecipe(linkRecipeData);
        }

        onSaved();
        onClose();
      } catch (err: any) {
        console.error(err);
        setError('Could not save recipe link. Please check your internet connection.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Manual or Photo Recipe
    if (!title.trim()) {
      setError('Please give your recipe a name!');
      return;
    }

    let finalIngredients = bulkIngredientsMode
      ? bulkIngredientsText.split('\n').map((s) => s.trim()).filter(Boolean)
      : ingredients.map((s) => s.trim()).filter(Boolean);

    if (finalIngredients.length === 0) {
      finalIngredients = ['As desired'];
    }

    let finalInstructions = bulkInstructionsMode
      ? bulkInstructionsText.split('\n').map((s) => s.trim()).filter(Boolean)
      : instructions.map((s) => s.trim()).filter(Boolean);

    if (finalInstructions.length === 0) {
      finalInstructions = ['Follow your favorite method or taste as you go!'];
    }

    setIsSaving(true);
    setError(null);

    try {
      const recipeData = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        category,
        prepTime: prepTime.trim(),
        cookTime: cookTime.trim(),
        servings: servings.trim(),
        storyNote: storyNote.trim(),
        contributorName: contributorName.trim() || 'The Goodmans',
        sourceType: sourceUrl ? ('url' as const) : ('manual' as const),
        sourceUrl: sourceUrl.trim(),
        imageUrl: imageUrl.trim(),
        ingredients: finalIngredients,
        instructions: finalInstructions,
      };

      if (isEditing && recipe?.id) {
        await updateRecipe(recipe.id, recipeData);
      } else {
        await createRecipe(recipeData);
      }

      onSaved();
      onClose();
    } catch (err: any) {
      console.error(err);
      setError('Could not save recipe. Please check your internet connection.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-warmgray-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="bg-cream-50 w-full max-w-3xl rounded-3xl shadow-lift border border-warmgray-200/80 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-cream-100 via-cream-50 to-cream-100 px-6 py-5 border-b border-warmgray-200/70 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-terracotta-100 border border-terracotta-300 flex items-center justify-center text-terracotta-600 font-bold text-xl shadow-soft">
              {activeTab === 'url' ? '🔗' : '📖'}
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-warmgray-900">
                {isEditing
                  ? 'Edit Recipe'
                  : activeTab === 'url'
                  ? 'Link a Recipe from Website'
                  : 'Add New Family Recipe'}
              </h2>
              <p className="text-xs sm:text-sm text-warmgray-500">
                {activeTab === 'url'
                  ? 'Paste any link to bookmark it in the Goodman Cookbook with an instant preview'
                  : 'Keep family traditions alive with photos, stories & kitchen tips'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-warmgray-400 hover:text-warmgray-700 hover:bg-warmgray-200/50 transition-smooth"
            aria-label="Close"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        {!isEditing && (
          <div className="px-6 pt-4 pb-2 bg-cream-50 border-b border-warmgray-200/50 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-smooth ${
                activeTab === 'manual'
                  ? 'bg-terracotta-500 text-white shadow-soft'
                  : 'bg-warmgray-100 text-warmgray-700 hover:bg-warmgray-200/70'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Write from Scratch</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('url')}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-smooth ${
                activeTab === 'url'
                  ? 'bg-terracotta-500 text-white shadow-soft'
                  : 'bg-warmgray-100 text-warmgray-700 hover:bg-warmgray-200/70'
              }`}
            >
              <LinkIcon className="w-4 h-4" />
              <span>Link from Website</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('photo')}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-smooth ${
                activeTab === 'photo'
                  ? 'bg-terracotta-500 text-white shadow-soft'
                  : 'bg-warmgray-100 text-warmgray-700 hover:bg-warmgray-200/70'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Add from Photo / Note</span>
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {error && (
            <div className="p-4 rounded-2xl bg-berry-50 border border-berry-200 text-berry-700 text-sm flex items-center space-x-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: PURE LINK BOOKMARK MODE (Simple 1-input with live embedded preview) */}
          {activeTab === 'url' ? (
            <form id="recipe-form" onSubmit={handleSave} className="space-y-6">
              <div className="p-5 rounded-2xl bg-terracotta-50/70 border border-terracotta-200 space-y-3">
                <label className="block text-sm font-bold text-warmgray-900 flex items-center space-x-2">
                  <Globe className="w-4 h-4 text-terracotta-600" />
                  <span>Website Address (URL)</span>
                </label>
                <p className="text-xs text-warmgray-600 leading-relaxed">
                  Paste the link to the recipe you found online. Anyone who clicks it will be taken right to the website!
                </p>
                <div className="relative">
                  <input
                    type="url"
                    required
                    autoFocus
                    placeholder="https://www.allrecipes.com/recipe/... or any food blog"
                    value={websiteLink}
                    onChange={(e) => {
                      setWebsiteLink(e.target.value);
                      handleLinkInputBlur(e.target.value);
                    }}
                    onBlur={(e) => handleLinkInputBlur(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 text-sm shadow-soft text-warmgray-900"
                  />
                  {isLoadingPreview && (
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center space-x-1.5 text-xs text-terracotta-600 font-medium">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading preview...</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Embedded Site Preview Card */}
              {linkPreview && (
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-warmgray-500">
                    Embedded Link Preview
                  </span>
                  <a
                    href={linkPreview.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block rounded-2xl border border-warmgray-200 bg-white p-4 shadow-soft hover:shadow-card transition-smooth overflow-hidden"
                  >
                    <div className="flex flex-col sm:flex-row gap-4 items-start">
                      {linkPreview.imageUrl ? (
                        <div className="w-full sm:w-44 h-32 rounded-xl overflow-hidden bg-cream-200 shrink-0">
                          <img
                            src={linkPreview.imageUrl}
                            alt={linkPreview.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-smooth"
                          />
                        </div>
                      ) : (
                        <div className="w-full sm:w-36 h-28 rounded-xl bg-gradient-to-br from-cream-100 to-terracotta-100 border border-terracotta-200 flex flex-col items-center justify-center shrink-0">
                          <Globe className="w-8 h-8 text-terracotta-500 mb-1" />
                          <span className="text-[11px] font-semibold text-terracotta-700">
                            {linkPreview.siteName}
                          </span>
                        </div>
                      )}

                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center space-x-1.5 text-xs font-semibold text-terracotta-600">
                          <span>{linkPreview.siteName}</span>
                          <span>•</span>
                          <span className="flex items-center space-x-0.5 underline">
                            <span>Open in new tab</span>
                            <ExternalLink className="w-3 h-3" />
                          </span>
                        </div>
                        <h4 className="font-serif font-bold text-lg text-warmgray-900 group-hover:text-terracotta-600 transition-smooth">
                          {linkPreview.title}
                        </h4>
                        {linkPreview.description && (
                          <p className="text-xs text-warmgray-600 line-clamp-2 leading-relaxed">
                            {linkPreview.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </a>
                </div>
              )}

              {/* Category & Contributor Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-warmgray-200/70">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Recipe['category'])}
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 font-medium text-warmgray-800 text-sm shadow-soft"
                  >
                    <option value="Dinners">🥘 Dinners</option>
                    <option value="Family Favorites">⭐ Family Favorites</option>
                    <option value="Baking & Desserts">🥖 Baking & Desserts</option>
                    <option value="Soups & Salads">🥗 Soups & Salads</option>
                    <option value="Breakfast">🥞 Breakfast</option>
                    <option value="Other">🍴 Other</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                    Recommended By / Note
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Found by Mom & Dad"
                    value={contributorName}
                    onChange={(e) => setContributorName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 text-sm text-warmgray-800 shadow-soft"
                  />
                </div>
              </div>

              {/* Family Story / Why We Love It */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                  Optional Family Note or Modification
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Grandma makes this every Thanksgiving! We usually double the garlic..."
                  value={storyNote}
                  onChange={(e) => setStoryNote(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 text-sm text-warmgray-800"
                />
              </div>
            </form>
          ) : (
            /* TAB 2 & 3: MANUAL WRITING OR PHOTO ENTRY FORM */
            <form id="recipe-form" onSubmit={handleSave} className="space-y-6">
              {/* Title & Category */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                    Recipe Title <span className="text-terracotta-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mom's Famous Sunday Pot Roast"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 font-serif text-lg text-warmgray-900 shadow-soft"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Recipe['category'])}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 font-medium text-warmgray-800 shadow-soft"
                  >
                    <option value="Dinners">🥘 Dinners</option>
                    <option value="Family Favorites">⭐ Family Favorites</option>
                    <option value="Baking & Desserts">🥖 Baking & Desserts</option>
                    <option value="Soups & Salads">🥗 Soups & Salads</option>
                    <option value="Breakfast">🥞 Breakfast</option>
                    <option value="Other">🍴 Other</option>
                  </select>
                </div>
              </div>

              {/* Subtitle / Description */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                  Short Description
                </label>
                <input
                  type="text"
                  placeholder="e.g. Tender carrots and potatoes with slow-cooked shredded chuck roast"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 text-sm text-warmgray-800"
                />
              </div>

              {/* Photo Section */}
              <div className="p-5 rounded-2xl bg-cream-100/90 border border-warmgray-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-warmgray-700 flex items-center space-x-1.5">
                    <ImageIcon className="w-4 h-4 text-terracotta-500" />
                    <span>Recipe Photo / Handwritten Card</span>
                  </label>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="text-xs text-berry-600 hover:text-berry-700 font-medium flex items-center space-x-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Photo</span>
                    </button>
                  )}
                </div>

                {imageUrl ? (
                  <div className="relative rounded-2xl overflow-hidden border border-warmgray-200 shadow-soft aspect-video max-h-56 bg-warmgray-100 flex items-center justify-center">
                    <img
                      src={imageUrl}
                      alt={title || 'Recipe preview'}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 right-2 px-3 py-1 bg-warmgray-900/70 text-white rounded-lg text-xs backdrop-blur-sm">
                      Photo attached
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-warmgray-300 hover:border-terracotta-400 rounded-2xl p-6 text-center bg-white/60 transition-smooth">
                    {isUploadingImage ? (
                      <div className="flex flex-col items-center space-y-2 py-4">
                        <Loader2 className="w-8 h-8 text-terracotta-500 animate-spin" />
                        <p className="text-sm font-medium text-warmgray-600">
                          Processing photo for the cookbook...
                        </p>
                      </div>
                    ) : (
                      <label className="cursor-pointer flex flex-col items-center space-y-2">
                        <div className="w-12 h-12 rounded-2xl bg-terracotta-100 text-terracotta-600 flex items-center justify-center shadow-soft">
                          <Upload className="w-6 h-6" />
                        </div>
                        <span className="text-sm font-semibold text-warmgray-800">
                          Upload a photo of the dish or recipe card
                        </span>
                        <span className="text-xs text-warmgray-500">
                          Tap to take a photo on your phone or choose from your album
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handlePhotoSelect}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>

              {/* Times & Contributor */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-warmgray-600 mb-1">
                    ⏱️ Prep Time
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 15 min"
                    value={prepTime}
                    onChange={(e) => setPrepTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-warmgray-600 mb-1">
                    🍳 Cook Time
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 45 min"
                    value={cookTime}
                    onChange={(e) => setCookTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-warmgray-600 mb-1">
                    🍽️ Servings
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 6 servings"
                    value={servings}
                    onChange={(e) => setServings(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-warmgray-600 mb-1">
                    ❤️ Contributor
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mom, Grandma, etc."
                    value={contributorName}
                    onChange={(e) => setContributorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                  />
                </div>
              </div>

              {/* Family Story Note */}
              <div className="space-y-1.5 p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                <label className="block text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center space-x-1.5">
                  <span>💛 Family Story or Memory Note</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Where does this recipe come from? Special memories, holiday tips, or secret tricks..."
                  value={storyNote}
                  onChange={(e) => setStoryNote(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm text-warmgray-800"
                />
              </div>

              {/* Ingredients Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold uppercase tracking-wider text-warmgray-800 flex items-center space-x-2">
                    <span>🥕 Ingredients</span>
                    <span className="text-xs font-normal text-warmgray-500">
                      ({ingredients.filter(Boolean).length} items)
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!bulkIngredientsMode) {
                        setBulkIngredientsText(ingredients.filter(Boolean).join('\n'));
                      } else {
                        const lines = bulkIngredientsText.split('\n').filter(Boolean);
                        setIngredients(lines.length ? lines : ['']);
                      }
                      setBulkIngredientsMode(!bulkIngredientsMode);
                    }}
                    className="text-xs text-terracotta-600 hover:text-terracotta-700 font-semibold"
                  >
                    {bulkIngredientsMode ? 'Switch to Step-by-Step lines' : '📝 Paste entire list at once'}
                  </button>
                </div>

                {bulkIngredientsMode ? (
                  <div className="space-y-1.5">
                    <textarea
                      rows={6}
                      placeholder="2 cups flour&#10;1 cup sugar&#10;1 tsp vanilla&#10;..."
                      value={bulkIngredientsText}
                      onChange={(e) => setBulkIngredientsText(e.target.value)}
                      className="w-full p-4 rounded-2xl bg-white border border-warmgray-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-terracotta-400 leading-relaxed"
                    />
                    <p className="text-xs text-warmgray-500">Enter each ingredient on a new line.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {ingredients.map((ing, idx) => (
                      <div key={idx} className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-warmgray-400 w-5 text-right">
                          {idx + 1}.
                        </span>
                        <input
                          type="text"
                          placeholder="e.g. 2 cups all-purpose flour"
                          value={ing}
                          onChange={(e) => handleUpdateIngredient(idx, e.target.value)}
                          className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveIngredient(idx)}
                          className="p-2 text-warmgray-400 hover:text-berry-600 rounded-lg transition-smooth"
                          title="Remove ingredient"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleAddIngredient}
                      className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-terracotta-600 hover:text-terracotta-700 bg-terracotta-50 hover:bg-terracotta-100 rounded-xl transition-smooth"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Another Ingredient</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Instructions Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold uppercase tracking-wider text-warmgray-800 flex items-center space-x-2">
                    <span>🥣 Instructions & Directions</span>
                    <span className="text-xs font-normal text-warmgray-500">
                      ({instructions.filter(Boolean).length} steps)
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!bulkInstructionsMode) {
                        setBulkInstructionsText(instructions.filter(Boolean).join('\n'));
                      } else {
                        const lines = bulkInstructionsText.split('\n').filter(Boolean);
                        setInstructions(lines.length ? lines : ['']);
                      }
                      setBulkInstructionsMode(!bulkInstructionsMode);
                    }}
                    className="text-xs text-terracotta-600 hover:text-terracotta-700 font-semibold"
                  >
                    {bulkInstructionsMode ? 'Switch to Step-by-Step lines' : '📝 Paste entire recipe text at once'}
                  </button>
                </div>

                {bulkInstructionsMode ? (
                  <div className="space-y-1.5">
                    <textarea
                      rows={7}
                      placeholder="Step 1: Preheat oven to 350°F...&#10;Step 2: Mix wet ingredients...&#10;Step 3: Bake for 40 minutes..."
                      value={bulkInstructionsText}
                      onChange={(e) => setBulkInstructionsText(e.target.value)}
                      className="w-full p-4 rounded-2xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400 leading-relaxed"
                    />
                    <p className="text-xs text-warmgray-500">Enter each step on a new line.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {instructions.map((step, idx) => (
                      <div key={idx} className="flex items-start space-x-2">
                        <span className="text-xs font-bold text-warmgray-500 bg-cream-200 rounded-lg w-6 h-6 flex items-center justify-center shrink-0 mt-2">
                          {idx + 1}
                        </span>
                        <textarea
                          rows={2}
                          placeholder={`Describe step ${idx + 1}...`}
                          value={step}
                          onChange={(e) => handleUpdateInstruction(idx, e.target.value)}
                          className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveInstruction(idx)}
                          className="p-2 text-warmgray-400 hover:text-berry-600 rounded-lg transition-smooth mt-1"
                          title="Remove step"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleAddInstruction}
                      className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-terracotta-600 hover:text-terracotta-700 bg-terracotta-50 hover:bg-terracotta-100 rounded-xl transition-smooth"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Another Step</span>
                    </button>
                  </div>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Footer actions */}
        <div className="bg-cream-100 px-6 py-4 border-t border-warmgray-200/80 flex items-center justify-between sticky bottom-0 z-10">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-warmgray-300 bg-white hover:bg-warmgray-50 text-warmgray-700 font-medium text-sm transition-smooth"
          >
            Cancel
          </button>

          <button
            type="submit"
            form="recipe-form"
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 active:scale-95 text-white font-semibold text-sm flex items-center space-x-2 shadow-soft hover:shadow-card transition-smooth disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving to Cookbook...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>
                  {isEditing
                    ? 'Save Changes'
                    : activeTab === 'url'
                    ? 'Save Recipe Bookmark'
                    : 'Add to Cookbook'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
